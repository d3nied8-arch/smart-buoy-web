#include <WiFi.h>
#include <HTTPClient.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <EEPROM.h>

// ============ WiFi Configuration ============
const char* ssid = "BUBBLES";
const char* password = "06092026";

// ============ Firebase Configuration ============
const char* firebaseHost = "smart-buoy-e1c99-default-rtdb.firebaseio.com";
const char* firebasePath = "/sensor_data.json";
const char* firebaseAPIKey = "AIzaSyD4TRY3OBJ6dAzd-XZaZDAGDAWoSHYpQnU";

// ============ Google Sheets Configuration ============
const char* googleSheetsUrl = "https://script.google.com/macros/s/AKfycbzckkPvFF2e3GiPJ2PNqEoJia63bDJ33iClx4DjtZFLiBYYp5aE3voJBtNw9Sx18Js/exec";

// ============ Telegram Configuration ============
// ⚠️ REPLACE THESE WITH YOUR ACTUAL BOT TOKEN AND GROUP CHAT ID
const char* telegramBotToken = "8975756826:AAEJhclVGT59EpPVhz_93VgHUOuBu6PDmjY";
const char* telegramChatId = "-1004319737987";

// ============ Pin Definitions ============
#define ONE_WIRE_BUS 4
#define TURBIDITY_PIN 34
#define PH_PIN 35
#define AERATOR_PIN 13
#define BATTERY_PIN 33

// ============ AERATOR SETTINGS ============
#define AERATOR_ON_TIME 120000
#define AERATOR_COOLDOWN_TIME 120000
// ============ SENSOR THRESHOLDS ============
#define PH_LOWER_LIMIT 6.5
#define PH_UPPER_LIMIT 9.0
#define TEMP_LOWER_LIMIT 25.0
#define TEMP_UPPER_LIMIT 30.0
#define TURBIDITY_LOWER_LIMIT 0.0
#define TURBIDITY_UPPER_LIMIT 75.0

// ============ pH Settings ============
#define EEPROM_SIZE 512
#define EEPROM_ADDR_PH7 100
#define EEPROM_ADDR_PH4 104
#define EEPROM_ADDR_PH_VALID 108
#define EEPROM_ADDR_TURBIDITY_0 110
#define EEPROM_ADDR_TURBIDITY_100 114

#define NORMAL_SAMPLES 50
#define CALIBRATION_SAMPLES 100

// ============ Turbidity Calibration Settings ============
#define TURBIDITY_DEFAULT_0 2966
#define TURBIDITY_DEFAULT_100 500

// ============ BATTERY SETTINGS ============
#define BATTERY_SAMPLES 50
#define R1 47000.0
#define R2 10000.0
#define DIVIDER_RATIO_BATTERY (R2 / (R1 + R2))
#define ADC_REFERENCE 3.3
#define ADC_RESOLUTION 4095.0
#define CALIBRATION_FACTOR 1.088

// ============ FILTER SETTINGS ============
#define READ_DELAY 100

// ============ TIMING SETTINGS ============
#define DISPLAY_INTERVAL 3000
#define FIREBASE_INTERVAL 3000
#define SHEETS_INTERVAL 300000

// ============ pH Global Variables ============
const float R_TOP = 10000.0;
const float R_BOTTOM = 20000.0;
const float DIVIDER_RATIO = R_BOTTOM / (R_TOP + R_BOTTOM);

const float DEFAULT_PH7_VOLTAGE = 3.936;
const float DEFAULT_PH4_VOLTAGE = 4.469;

float PH7_VOLTAGE;
float PH4_VOLTAGE;
float SLOPE;
float OFFSET;
bool pHCalibrated = false;

// ============ Turbidity Global Variables ============
int turbidity_0_value = TURBIDITY_DEFAULT_0;
int turbidity_100_value = TURBIDITY_DEFAULT_100;

// ============ Mode Flags ============
bool calibrationMode = false;
bool turbidCalibrationMode = false;
bool phCalibrationMode = false;

// ============ Stabilization Flag ============
bool stabilizationComplete = false;

// ============ Aerator State ============
enum AeratorState {
  AERATOR_IDLE,
  AERATOR_RUNNING,
  AERATOR_COOLDOWN_STATE
};

AeratorState aeratorState = AERATOR_IDLE;
unsigned long aeratorStartTime = 0;
unsigned long aeratorCooldownStartTime = 0;
bool aeratorTriggered = false;

// ============ WiFi Reconnection Variables ============
unsigned long lastWiFiCheck = 0;
const unsigned long WiFi_CHECK_INTERVAL = 30000;
int wifiReconnectAttempts = 0;
const int MAX_WIFI_RECONNECT_ATTEMPTS = 5;

// ============ Timing Variables ============
unsigned long lastDisplayTime = 0;
unsigned long lastFirebaseTime = 0;
unsigned long lastSheetsTime = 0;

// ============ Heartbeat Counter ============
unsigned long heartbeatCounter = 0;

// ============ Objects ============
OneWire oneWire(ONE_WIRE_BUS);
DallasTemperature sensors(&oneWire);

// ============ Function Prototypes ============
void processCommand(String command);

float readPHVoltage(int samples);
void updateCalibration();
void savePHCalibration();
void loadPHCalibration();
void resetPHCalibration();
void calibratePH7();
void calibratePH4();
void enterPHCalibrationMode();
void exitPHCalibrationMode();

int readRawTurbidity();
int readFilteredTurbidity();
void calibrateTurbidity0();
void calibrateTurbidity100();
void saveTurbidityCalibration();
void loadTurbidityCalibration();
void resetTurbidityCalibration();
float calculateTurbidity(int raw);
void enterTurbidCalibrationMode();
void exitTurbidCalibrationMode();

float readBatteryVoltage();
float getBatteryPercentage(float voltage);

void checkAerator(float temp, float pH, float turbidity);
void startAerator();
void stopAerator();
void startCooldown();
void updateAerator();
void showAeratorStatus();
int getAeratorRemainingSeconds();

void sendToFirebase(float temp, float pH, float turbidity, float batteryPercentage, int aeratorRemaining);
void sendToGoogleSheets(float temp, float pH, float turbidity);
void sendTelegramAlert(String message);
void connectToWiFi();
void checkWiFi();
void showStatus();

// ============ Setup ============
void setup() {
  Serial.begin(115200);
  
  pinMode(AERATOR_PIN, OUTPUT);
  digitalWrite(AERATOR_PIN, LOW);
  
  EEPROM.begin(EEPROM_SIZE);
  
  loadPHCalibration();
  loadTurbidityCalibration();
  
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
  analogSetPinAttenuation(PH_PIN, ADC_11db);
  
  sensors.begin();
  
  WiFi.setSleep(false);
  connectToWiFi();
  
  // ============================================================
  // ===== STABILIZATION PERIOD =====
  // ============================================================
  Serial.println();
  Serial.println("============================================");
  Serial.println("    🔄 SENSOR STABILIZATION PERIOD");
  Serial.println("============================================");
  
  for (int remaining = 120; remaining > 0; remaining -= 5) {
    Serial.print("  ⏱️ ");
    Serial.print(remaining);
    Serial.println(" seconds remaining...");
    
    sensors.requestTemperatures();
    float temp = sensors.getTempCByIndex(0);
    float voltage = readPHVoltage(NORMAL_SAMPLES);
    float pH = (SLOPE * voltage) + OFFSET;
    if (pH < 0.0) pH = 0.0;
    if (pH > 14.0) pH = 14.0;
    int turbRaw = readFilteredTurbidity();
    float turbPercent = calculateTurbidity(turbRaw);
    float batteryVoltage = readBatteryVoltage();
    float batteryPercent = getBatteryPercentage(batteryVoltage);
    
    Serial.print("     📊 ");
    Serial.print(temp, 1);
    Serial.print("°C | pH: ");
    Serial.print(pH, 2);
    Serial.print(" | Turbidity: ");
    Serial.print(turbPercent, 1);
    Serial.print("% | Battery: ");
    Serial.print(batteryVoltage, 2);
    Serial.print("V (");
    Serial.print(batteryPercent, 0);
    Serial.println("%)");
    
    if (WiFi.status() == WL_CONNECTED) {
      sendToFirebase(temp, pH, turbPercent, batteryPercent, 0);
    } else {
      Serial.println("     ⚠ WiFi disconnected - Skipping Firebase send");
    }
    
    delay(5000);
  }
  
  stabilizationComplete = true;
  
  sensors.requestTemperatures();
  float temp = sensors.getTempCByIndex(0);
  float voltage = readPHVoltage(NORMAL_SAMPLES);
  float pH = (SLOPE * voltage) + OFFSET;
  if (pH < 0.0) pH = 0.0;
  if (pH > 14.0) pH = 14.0;
  int turbRaw = readFilteredTurbidity();
  float turbPercent = calculateTurbidity(turbRaw);
  float batteryVoltage = readBatteryVoltage();
  float batteryPercent = getBatteryPercentage(batteryVoltage);
  
  Serial.println("📊 Initial Readings:");
  Serial.print("   Temperature: ");
  Serial.print(temp, 1);
  Serial.println("°C");
  Serial.print("   pH: ");
  Serial.println(pH, 2);
  Serial.print("   Turbidity: ");
  Serial.print(turbPercent, 1);
  Serial.println("%");
  Serial.print("   Battery: ");
  Serial.print(batteryVoltage, 2);
  Serial.print("V (");
  Serial.print(batteryPercent, 0);
  Serial.println("%)");
  Serial.println();
  Serial.println("============================================");
  Serial.println("    LAKE WATER QUALITY MONITOR + AERATOR");
  Serial.println("============================================");
  Serial.println();
  Serial.print("📊 Calibration Factor: ");
  Serial.println(CALIBRATION_FACTOR, 3);
  Serial.println();
  Serial.println("📊 Thresholds:");
  Serial.print("  pH: ");
  Serial.print(PH_LOWER_LIMIT);
  Serial.print(" - ");
  Serial.println(PH_UPPER_LIMIT);
  Serial.print("  Temp: ");
  Serial.print(TEMP_LOWER_LIMIT);
  Serial.print(" - ");
  Serial.println(TEMP_UPPER_LIMIT);
  Serial.print("  Turbidity: ");
  Serial.print(TURBIDITY_LOWER_LIMIT);
  Serial.print(" - ");
  Serial.println(TURBIDITY_UPPER_LIMIT);
  Serial.println();
  Serial.println("📊 pH Commands:");
  Serial.println("  calph    - Enter pH calibration mode");
  Serial.println("  cal7     - Calibrate pH 7.0");
  Serial.println("  cal4     - Calibrate pH 4.0");
  Serial.println("  okph     - Exit pH calibration mode");
  Serial.println();
  Serial.println("📊 Turbidity Commands:");
  Serial.println("  calturbid - Enter turbidity calibration mode");
  Serial.println("  cal0     - Calibrate 0 NTU");
  Serial.println("  cal100   - Calibrate 100 NTU");
  Serial.println("  resetturbid - Reset turbidity calibration");
  Serial.println("  okturbid - Exit turbidity calibration mode");
  Serial.println();
  Serial.println("============================================");
  Serial.println();
}

// ============ pH FUNCTIONS ============

float readPHVoltage(int samples) {
  float totalVoltage = 0.0;
  
  for (int i = 0; i < samples; i++) {
    uint32_t adc_mV = analogReadMilliVolts(PH_PIN);
    float adcVoltage = adc_mV / 1000.0;
    float sensorVoltage = adcVoltage / DIVIDER_RATIO;
    totalVoltage += sensorVoltage;
    delay(10);
  }
  
  return totalVoltage / samples;
}

void updateCalibration() {
  if (pHCalibrated && PH7_VOLTAGE > 0 && PH4_VOLTAGE > 0) {
    SLOPE = (4.00 - 7.00) / (PH4_VOLTAGE - PH7_VOLTAGE);
    OFFSET = 7.00 - (SLOPE * PH7_VOLTAGE);
  } else {
    SLOPE = (4.00 - 7.00) / (DEFAULT_PH4_VOLTAGE - DEFAULT_PH7_VOLTAGE);
    OFFSET = 7.00 - (SLOPE * DEFAULT_PH7_VOLTAGE);
  }
}

void savePHCalibration() {
  EEPROM.put(EEPROM_ADDR_PH7, PH7_VOLTAGE);
  EEPROM.put(EEPROM_ADDR_PH4, PH4_VOLTAGE);
  EEPROM.put(EEPROM_ADDR_PH_VALID, true);
  EEPROM.commit();
  
  Serial.println("✅ pH calibration saved to EEPROM!");
}

void loadPHCalibration() {
  bool valid;
  EEPROM.get(EEPROM_ADDR_PH_VALID, valid);
  
  if (valid) {
    EEPROM.get(EEPROM_ADDR_PH7, PH7_VOLTAGE);
    EEPROM.get(EEPROM_ADDR_PH4, PH4_VOLTAGE);
    pHCalibrated = true;
    
    Serial.println("📂 Loaded pH calibration from EEPROM");
    Serial.print("  pH 7.0 Voltage: ");
    Serial.print(PH7_VOLTAGE, 3);
    Serial.println("V");
    Serial.print("  pH 4.0 Voltage: ");
    Serial.print(PH4_VOLTAGE, 3);
    Serial.println("V");
  } else {
    PH7_VOLTAGE = DEFAULT_PH7_VOLTAGE;
    PH4_VOLTAGE = DEFAULT_PH4_VOLTAGE;
    pHCalibrated = false;
    Serial.println("⚠ No pH calibration found. Using defaults.");
  }
  
  updateCalibration();
}

void resetPHCalibration() {
  PH7_VOLTAGE = DEFAULT_PH7_VOLTAGE;
  PH4_VOLTAGE = DEFAULT_PH4_VOLTAGE;
  pHCalibrated = false;
  
  EEPROM.put(EEPROM_ADDR_PH_VALID, false);
  EEPROM.commit();
  
  updateCalibration();
}

void calibratePH7() {
  Serial.println();
  Serial.println("================================");
  Serial.println("pH 7 CALIBRATION");
  Serial.println("================================");
  Serial.println();
  Serial.println("Place the probe in pH 7.00 buffer.");
  Serial.println("Wait until the reading is stable.");
  Serial.println();
  Serial.println("Starting measurement in 5 seconds...");
  
  for (int i = 5; i > 0; i--) {
    Serial.print("  ");
    Serial.print(i);
    Serial.println(" seconds...");
    delay(1000);
  }
  
  Serial.println();
  Serial.println("Measuring...");
  
  float voltage = readPHVoltage(CALIBRATION_SAMPLES);
  
  Serial.println();
  Serial.print("Measured voltage: ");
  Serial.print(voltage, 4);
  Serial.println(" V");
  
  PH7_VOLTAGE = voltage;
  pHCalibrated = true;
  savePHCalibration();
  updateCalibration();
  
  Serial.println();
  Serial.println("✅ pH 7 CALIBRATION SAVED.");
}

void calibratePH4() {
  Serial.println();
  Serial.println("================================");
  Serial.println("pH 4 CALIBRATION");
  Serial.println("================================");
  Serial.println();
  Serial.println("Place the probe in pH 4.00 buffer.");
  Serial.println("Wait until the reading is stable.");
  Serial.println();
  Serial.println("Starting measurement in 5 seconds...");
  
  for (int i = 5; i > 0; i--) {
    Serial.print("  ");
    Serial.print(i);
    Serial.println(" seconds...");
    delay(1000);
  }
  
  Serial.println();
  Serial.println("Measuring...");
  
  float voltage = readPHVoltage(CALIBRATION_SAMPLES);
  
  Serial.println();
  Serial.print("Measured voltage: ");
  Serial.print(voltage, 4);
  Serial.println(" V");
  
  PH4_VOLTAGE = voltage;
  pHCalibrated = true;
  savePHCalibration();
  updateCalibration();
  
  Serial.println();
  Serial.println("✅ pH 4 CALIBRATION SAVED.");
}

void enterPHCalibrationMode() {
  phCalibrationMode = true;
  calibrationMode = true;
  Serial.println();
  Serial.println("============================================");
  Serial.println("    🔧 pH CALIBRATION MODE ENABLED");
  Serial.println("============================================");
}

void exitPHCalibrationMode() {
  phCalibrationMode = false;
  calibrationMode = false;
  Serial.println();
  Serial.println("============================================");
  Serial.println("    ✅ pH CALIBRATION MODE EXITED");
  Serial.println("============================================");
  Serial.println();
}

// ============ Turbidity Functions ============

int readRawTurbidity() {
  return analogRead(TURBIDITY_PIN);
}

int readFilteredTurbidity() {
  static int readings[8];
  static int index = 0;
  static long total = 0;
  
  total = total - readings[index];
  readings[index] = readRawTurbidity();
  total = total + readings[index];
  index = (index + 1) % 8;
  
  return total / 8;
}

float calculateTurbidity(int raw) {
    if (turbidity_0_value == 0 || turbidity_100_value == 0) {
        float percent = ((TURBIDITY_DEFAULT_0 - raw) / TURBIDITY_DEFAULT_0) * 100.0;
        if (percent < 0) percent = 0;
        if (percent > 100) percent = 100;
        return percent;
    }
    
    float range = turbidity_0_value - turbidity_100_value;
    
    if (range < 0) {
        range = -range;
        float percent = ((raw - turbidity_0_value) / range) * 100.0;
        if (percent < 0) percent = 0;
        if (percent > 100) percent = 100;
        return percent;
    }
    
    float percent = ((turbidity_0_value - raw) / range) * 100.0;
    if (percent < 0) percent = 0;
    if (percent > 100) percent = 100;
    return percent;
}

void calibrateTurbidity0() {
  Serial.println();
  Serial.println("=== 0 NTU Calibration (Clean Water) ===");
  Serial.println("📌 Place sensor in CLEAR WATER (0 NTU)");
  Serial.println("⏳ Taking 20 readings...");
  
  long sum = 0;
  for (int i = 0; i < 20; i++) {
    int v = readRawTurbidity();
    sum += v;
    Serial.print("  Reading ");
    Serial.print(i + 1);
    Serial.print(": ");
    Serial.println(v);
    delay(READ_DELAY);
  }
  
  turbidity_0_value = sum / 20;
  Serial.println();
  Serial.print("✅ Average 0 NTU Value: ");
  Serial.println(turbidity_0_value);
  Serial.println("============================================");
  Serial.println();
  
  saveTurbidityCalibration();
}

void calibrateTurbidity100() {
  Serial.println();
  Serial.println("=== 100 NTU Calibration (Dirty Water) ===");
  Serial.println("📌 Place sensor in 100 NTU STANDARD or DIRTY WATER");
  Serial.println("⏳ Taking 20 readings...");
  
  long sum = 0;
  for (int i = 0; i < 20; i++) {
    int v = readRawTurbidity();
    sum += v;
    Serial.print("  Reading ");
    Serial.print(i + 1);
    Serial.print(": ");
    Serial.println(v);
    delay(READ_DELAY);
  }
  
  turbidity_100_value = sum / 20;
  Serial.println();
  Serial.print("✅ Average 100 NTU Value: ");
  Serial.println(turbidity_100_value);
  Serial.println("============================================");
  Serial.println();
  
  saveTurbidityCalibration();
}

void saveTurbidityCalibration() {
  EEPROM.put(EEPROM_ADDR_TURBIDITY_0, turbidity_0_value);
  EEPROM.put(EEPROM_ADDR_TURBIDITY_100, turbidity_100_value);
  EEPROM.commit();
  Serial.println("✅ Turbidity calibration saved to EEPROM!");
}

void loadTurbidityCalibration() {
  int saved0, saved100;
  EEPROM.get(EEPROM_ADDR_TURBIDITY_0, saved0);
  EEPROM.get(EEPROM_ADDR_TURBIDITY_100, saved100);
  
  if (saved0 != 0 && saved100 != 0 && saved0 > saved100) {
    turbidity_0_value = saved0;
    turbidity_100_value = saved100;
    Serial.print("✅ Loaded turbidity calibration: 0 NTU=");
    Serial.print(turbidity_0_value);
    Serial.print(", 100 NTU=");
    Serial.println(turbidity_100_value);
  } else {
    turbidity_0_value = TURBIDITY_DEFAULT_0;
    turbidity_100_value = TURBIDITY_DEFAULT_100;
    Serial.println("⚠ No turbidity calibration found. Using defaults.");
  }
}

void resetTurbidityCalibration() {
  turbidity_0_value = TURBIDITY_DEFAULT_0;
  turbidity_100_value = TURBIDITY_DEFAULT_100;
  EEPROM.put(EEPROM_ADDR_TURBIDITY_0, 0);
  EEPROM.put(EEPROM_ADDR_TURBIDITY_100, 0);
  EEPROM.commit();
  Serial.println("🔄 Turbidity calibration reset to defaults.");
}

void enterTurbidCalibrationMode() {
  turbidCalibrationMode = true;
  calibrationMode = true;
  Serial.println();
  Serial.println("============================================");
  Serial.println("    🔧 TURBIDITY CALIBRATION MODE ENABLED");
  Serial.println("============================================");
  Serial.println("📌 Calibration Steps:");
  Serial.println("  1. Place sensor in CLEAR WATER (0 NTU)");
  Serial.println("  2. Type: cal0");
  Serial.println("  3. Place sensor in 100 NTU STANDARD");
  Serial.println("  4. Type: cal100");
  Serial.println("  5. Type: ok to exit");
  Serial.println("============================================");
  Serial.println();
}

void exitTurbidCalibrationMode() {
  turbidCalibrationMode = false;
  calibrationMode = false;
  Serial.println();
  Serial.println("============================================");
  Serial.println("    ✅ TURBIDITY CALIBRATION MODE EXITED");
  Serial.println("============================================");
  Serial.println();
}

// ============ BATTERY FUNCTIONS ============

float readBatteryVoltage() {
    uint32_t total = 0;
    
    for (int i = 0; i < BATTERY_SAMPLES; i++) {
        total += analogRead(BATTERY_PIN);
        delay(5);
    }
    
    float averageADC = total / (float)BATTERY_SAMPLES;
    float dividerVoltage = (averageADC / ADC_RESOLUTION) * ADC_REFERENCE;
    float batteryVoltage = (dividerVoltage / DIVIDER_RATIO_BATTERY) * CALIBRATION_FACTOR;
    
    return batteryVoltage;
}

float getBatteryPercentage(float voltage) {
    if (voltage >= 13.6) return 100.0;
    if (voltage >= 13.4) return map(voltage * 100, 1340, 1360, 80, 100);
    if (voltage >= 13.3) return map(voltage * 100, 1330, 1340, 70, 80);
    if (voltage >= 13.2) return map(voltage * 100, 1320, 1330, 60, 70);
    if (voltage >= 13.1) return map(voltage * 100, 1310, 1320, 50, 60);
    if (voltage >= 13.0) return map(voltage * 100, 1300, 1310, 40, 50);
    if (voltage >= 12.9) return map(voltage * 100, 1290, 1300, 30, 40);
    if (voltage >= 12.8) return map(voltage * 100, 1280, 1290, 20, 30);
    if (voltage >= 12.0) return map(voltage * 100, 1200, 1280, 10, 20);
    if (voltage >= 10.0) return map(voltage * 100, 1000, 1200, 0, 10);
    return 0.0;
}

// ============ WiFi Functions ============

void connectToWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✓ WiFi connected!");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
    wifiReconnectAttempts = 0;
  } else {
    Serial.println("\n✗ WiFi connection failed!");
  }
}

void checkWiFi() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠ WiFi disconnected! Attempting to reconnect...");
    WiFi.disconnect();
    delay(1000);
    WiFi.begin(ssid, password);
    
    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 20) {
      delay(500);
      Serial.print(".");
      attempts++;
    }
    
    if (WiFi.status() == WL_CONNECTED) {
      Serial.println("\n✓ WiFi reconnected!");
      Serial.print("IP address: ");
      Serial.println(WiFi.localIP());
      wifiReconnectAttempts = 0;
    } else {
      Serial.println("\n✗ WiFi reconnection failed!");
      wifiReconnectAttempts++;
      if (wifiReconnectAttempts >= MAX_WIFI_RECONNECT_ATTEMPTS) {
        Serial.println("⚠ Too many WiFi failures. Restarting ESP32...");
        delay(1000);
        ESP.restart();
      }
    }
  }
}

// ============ AERATOR FUNCTIONS ============

void checkAerator(float temp, float pH, float turbidity) {
  if (!stabilizationComplete) {
    return;
  }
  
  bool phOutOfRange = (pH < PH_LOWER_LIMIT || pH > PH_UPPER_LIMIT);
  bool tempOutOfRange = (temp < TEMP_LOWER_LIMIT || temp > TEMP_UPPER_LIMIT);
  bool turbidityOutOfRange = (turbidity > TURBIDITY_UPPER_LIMIT);
  
  if ((phOutOfRange || tempOutOfRange || turbidityOutOfRange) && aeratorState == AERATOR_IDLE) {
    Serial.println("⚠ SENSOR OUT OF RANGE! Starting aerator...");
    
    if (phOutOfRange) {
      Serial.print("  pH: ");
      Serial.println(pH, 1);
    }
    if (tempOutOfRange) {
      Serial.print("  Temp: ");
      Serial.println(temp, 1);
    }
    if (turbidityOutOfRange) {
      Serial.print("  Turbidity: ");
      Serial.println(turbidity, 1);
    }
    
    startAerator(temp, pH, turbidity);
  }
}

void startAerator(float temp, float pH, float turbidity) {
  digitalWrite(AERATOR_PIN, HIGH);
  aeratorState = AERATOR_RUNNING;
  aeratorStartTime = millis();
  aeratorTriggered = true;
  Serial.println("🟢 AERATOR: ON (2 minutes)");

  // ============ SEND TELEGRAM ALERT ============
  String msg = "⚠️ <b>Water Quality Alert!</b>\n\n";
  if (pH < PH_LOWER_LIMIT || pH > PH_UPPER_LIMIT) {
    msg += "🧪 pH: " + String(pH, 1) + " (should be 6.5-9.0)\n";
  }
  if (temp < TEMP_LOWER_LIMIT || temp > TEMP_UPPER_LIMIT) {
    msg += "🌡️ Temp: " + String(temp, 1) + "°C (should be 25-30)\n";
  }
  if (turbidity > TURBIDITY_UPPER_LIMIT) {
    msg += "💧 Turbidity: " + String(turbidity, 1) + "% (above 75)\n";
  }
  sendTelegramAlert(msg);
}

void stopAerator() {
  digitalWrite(AERATOR_PIN, LOW);
  aeratorState = AERATOR_IDLE;
  aeratorTriggered = false;
  Serial.println("🔴 AERATOR: OFF");
}

void startCooldown() {
  digitalWrite(AERATOR_PIN, LOW);
  aeratorState = AERATOR_COOLDOWN_STATE;
  aeratorCooldownStartTime = millis();
  Serial.println("⏳ AERATOR: COOLDOWN (2 minutes)");
}

void updateAerator() {
  switch (aeratorState) {
    case AERATOR_RUNNING:
      if (millis() - aeratorStartTime >= AERATOR_ON_TIME) {
        Serial.println("⏰ Aerator ON time complete (2 min). Starting cooldown...");
        startCooldown();
      }
      break;
      
    case AERATOR_COOLDOWN_STATE:
      if (millis() - aeratorCooldownStartTime >= AERATOR_COOLDOWN_TIME) {
        Serial.println("✅ Cooldown complete (2 min). Aerator ready.");
        stopAerator();
      }
      break;
      
    case AERATOR_IDLE:
      break;
  }
}

int getAeratorRemainingSeconds() {
  switch (aeratorState) {
    case AERATOR_RUNNING: {
      unsigned long elapsed = millis() - aeratorStartTime;
      if (elapsed >= AERATOR_ON_TIME) return 0;
      return (int)((AERATOR_ON_TIME - elapsed) / 1000);
    }
    case AERATOR_COOLDOWN_STATE: {
      unsigned long elapsed = millis() - aeratorCooldownStartTime;
      if (elapsed >= AERATOR_COOLDOWN_TIME) return 0;
      return (int)((AERATOR_COOLDOWN_TIME - elapsed) / 1000);
    }
    case AERATOR_IDLE:
    default:
      return 0;
  }
}

void showAeratorStatus() {
  Serial.println("=== AERATOR STATUS ===");
  
  switch (aeratorState) {
    case AERATOR_IDLE:
      Serial.println("  State: IDLE (Ready)");
      break;
    case AERATOR_RUNNING:
      Serial.print("  State: RUNNING (FULL 2 MIN CYCLE)");
      {
        unsigned long elapsed = (millis() - aeratorStartTime) / 1000;
        Serial.print(" (");
        Serial.print(elapsed);
        Serial.println("s / 120s)");
      }
      break;
    case AERATOR_COOLDOWN_STATE:
      Serial.print("  State: COOLDOWN");
      {
        unsigned long cooldownElapsed = (millis() - aeratorCooldownStartTime) / 1000;
        Serial.print(" (");
        Serial.print(cooldownElapsed);
        Serial.println("s / 120s)");
      }
      break;
  }
  
  Serial.print("  Output Pin: GPIO ");
  Serial.println(AERATOR_PIN);
  Serial.print("  Digital Output: ");
  Serial.println(digitalRead(AERATOR_PIN) ? "HIGH (ON)" : "LOW (OFF)");
  Serial.println("=========================");
}

// ============ TELEGRAM ALERT ============
void sendTelegramAlert(String message) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠ WiFi not connected. Cannot send Telegram alert.");
    return;
  }

  HTTPClient http;
  http.setTimeout(5000);

  String url = "https://api.telegram.org/bot";
  url += telegramBotToken;
  url += "/sendMessage";

  http.begin(url);
  http.addHeader("Content-Type", "application/json");

  // Escape quotes in message to keep JSON valid
  String safeMessage = message;
  safeMessage.replace("\"", "\\\"");

  String payload = "{";
  payload += "\"chat_id\":\"" + String(telegramChatId) + "\",";
  payload += "\"text\":\"" + safeMessage + "\",";
  payload += "\"parse_mode\":\"HTML\"";
  payload += "}";

  int code = http.POST(payload);

  if (code == 200) {
    Serial.println("✓ Telegram: Alert sent successfully!");
  } else {
    Serial.print("✗ Telegram error: ");
    Serial.println(code);
  }
  http.end();
}

// ============ Data Sending Functions ============

void sendToFirebase(float temp, float pH, float turbidity, float batteryPercentage, int aeratorRemaining) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠ WiFi not connected. Cannot send to Firebase.");
    return;
  }
  
  HTTPClient http;
  http.setTimeout(5000);
  
  String url = "https://";
  url += firebaseHost;
  url += firebasePath;
  url += "?auth=";
  url += firebaseAPIKey;
  
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  
  heartbeatCounter++;
  
  String jsonPayload = "{";
  jsonPayload += "\"temperature\":" + String(temp, 2) + ",";
  jsonPayload += "\"pH\":" + String(pH, 1) + ",";
  jsonPayload += "\"turbidity\":" + String(turbidity, 1) + ",";
  jsonPayload += "\"batteryPercentage\":" + String(batteryPercentage, 0) + ",";
  jsonPayload += "\"aerator\":" + String(digitalRead(AERATOR_PIN) ? 1 : 0) + ",";
  jsonPayload += "\"aeratorRemaining\":" + String(aeratorRemaining) + ",";
  jsonPayload += "\"heartbeat\":" + String(heartbeatCounter);
  jsonPayload += "}";
  
  int httpResponseCode = http.PUT(jsonPayload);
  
  if (httpResponseCode == 200) {
    Serial.print("✓ Firebase: Data sent successfully! (heartbeat=");
    Serial.print(heartbeatCounter);
    Serial.println(")");
  } else {
    Serial.print("✗ Firebase error: ");
    Serial.println(httpResponseCode);
  }
  http.end();
}

void sendToGoogleSheets(float temp, float pH, float turbidity) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠ WiFi not connected. Cannot send to Google Sheets.");
    return;
  }
  
  HTTPClient http;
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.setTimeout(10000);
  
  http.begin(googleSheetsUrl);
  http.addHeader("Content-Type", "application/json");
  
  String jsonPayload = "{";
  jsonPayload += "\"temperature\":" + String(temp, 2) + ",";
  jsonPayload += "\"pH\":" + String(pH, 1) + ",";
  jsonPayload += "\"turbidity\":" + String(turbidity, 1) + ",";
  jsonPayload += "\"aerator\":" + String(digitalRead(AERATOR_PIN) ? 1 : 0);
  jsonPayload += "}";
  
  int httpResponseCode = http.POST(jsonPayload);
  
  if (httpResponseCode == 200 || httpResponseCode == 302) {
    Serial.print("✓ Google Sheets: Data sent successfully! (");
    Serial.print(httpResponseCode);
    Serial.println(")");
  } else if (httpResponseCode > 0) {
    Serial.print("Google Sheets response: ");
    Serial.println(httpResponseCode);
  } else {
    Serial.print("✗ Google Sheets error: ");
    Serial.println(httpResponseCode);
  }
  http.end();
}

// ============ Show Status ============

void showStatus() {
  Serial.println("=== CALIBRATION STATUS ===");
  Serial.println();
  Serial.println("pH Calibration (Two-Point):");
  if (pHCalibrated) {
    Serial.print("  pH 7.0 Voltage: ");
    Serial.print(PH7_VOLTAGE, 3);
    Serial.println("V");
    Serial.print("  pH 4.0 Voltage: ");
    Serial.print(PH4_VOLTAGE, 3);
    Serial.println("V");
    Serial.print("  Slope: ");
    Serial.println(SLOPE, 6);
    Serial.print("  Offset: ");
    Serial.println(OFFSET, 6);
    Serial.println("  Status: ✅ CALIBRATED");
  } else {
    Serial.println("  Status: ❌ NOT CALIBRATED");
    Serial.println("  Using default values");
  }
  Serial.println("  Thresholds: 6.5 - 9.0");
  Serial.println();
  Serial.println("Turbidity Calibration:");
  if (turbidity_0_value > 0 && turbidity_100_value > 0 && turbidity_0_value > turbidity_100_value) {
    Serial.print("  0 NTU (Clean) Value: ");
    Serial.println(turbidity_0_value);
    Serial.print("  100 NTU (Dirty) Value: ");
    Serial.println(turbidity_100_value);
    Serial.println("  Threshold: < 75%");
    Serial.println("  Status: ✅ CALIBRATED");
  } else {
    Serial.println("  Status: ❌ NOT CALIBRATED");
  }
  Serial.println();
  Serial.println("Battery Monitor:");
  float voltage = readBatteryVoltage();
  float percent = getBatteryPercentage(voltage);
  Serial.print("  Voltage: ");
  Serial.print(voltage, 2);
  Serial.println("V");
  Serial.print("  Percentage: ");
  Serial.print(percent, 0);
  Serial.println("%");
  Serial.println("=============================");
  
  showAeratorStatus();
}

// ============ Process Commands ============

void processCommand(String command) {
  command.trim();
  command.toLowerCase();
  
  if (command == "calph") {
    if (!calibrationMode) {
      enterPHCalibrationMode();
    } else if (phCalibrationMode) {
      Serial.println("⚠ Already in pH calibration mode.");
    } else {
      Serial.println("⚠ Already in calibration mode. Type 'ok' or 'run' to exit first.");
    }
    return;
  }
  
  if (command == "cal7") {
    if (phCalibrationMode) {
      calibratePH7();
    } else {
      Serial.println("⚠ Not in pH calibration mode. Type 'calph' first.");
    }
    return;
  }
  
  if (command == "cal4") {
    if (phCalibrationMode) {
      calibratePH4();
    } else {
      Serial.println("⚠ Not in pH calibration mode. Type 'calph' first.");
    }
    return;
  }
  
  if (command == "okph") {
    if (phCalibrationMode) {
      exitPHCalibrationMode();
    } else {
      Serial.println("⚠ Not in pH calibration mode.");
    }
    return;
  }
  
  if (command == "calturbid") {
    if (!calibrationMode) {
      enterTurbidCalibrationMode();
    } else if (turbidCalibrationMode) {
      Serial.println("⚠ Already in turbidity calibration mode.");
    } else {
      Serial.println("⚠ Already in calibration mode. Type 'ok' or 'run' to exit first.");
    }
    return;
  }
  
  if (command == "cal0") {
    if (turbidCalibrationMode) {
      calibrateTurbidity0();
    } else {
      Serial.println("⚠ Not in turbidity calibration mode. Type 'calturbid' first.");
    }
    return;
  }
  
  if (command == "cal100") {
    if (turbidCalibrationMode) {
      calibrateTurbidity100();
    } else {
      Serial.println("⚠ Not in turbidity calibration mode. Type 'calturbid' first.");
    }
    return;
  }
  
  if (command == "resetturbid") {
    resetTurbidityCalibration();
    return;
  }
  
  if (command == "okturbid") {
    if (turbidCalibrationMode) {
      exitTurbidCalibrationMode();
    } else {
      Serial.println("⚠ Not in turbidity calibration mode.");
    }
    return;
  }
}

// ============ Main Loop ============

void loop() {
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    processCommand(command);
  }
  
  if (calibrationMode) {
    if (turbidCalibrationMode) {
      int raw = readRawTurbidity();
      int filtered = readFilteredTurbidity();
      float turbidity = calculateTurbidity(filtered);
      
      Serial.print("📊 Turbidity: ");
      Serial.print(turbidity, 1);
      Serial.print("%  |  Raw: ");
      Serial.print(raw);
      Serial.print("  |  Filtered: ");
      Serial.println(filtered);
      
      delay(500);
    } else if (phCalibrationMode) {
      float voltage = readPHVoltage(NORMAL_SAMPLES);
      float pH = (SLOPE * voltage) + OFFSET;
      
      if (pH < 0.0) pH = 0.0;
      if (pH > 14.0) pH = 14.0;
      
      Serial.print("📊 Voltage: ");
      Serial.print(voltage, 3);
      Serial.print(" V    pH: ");
      Serial.println(pH, 1);
      
      delay(500);
    }
    return;
  }
  
  if (millis() - lastWiFiCheck >= WiFi_CHECK_INTERVAL) {
    lastWiFiCheck = millis();
    checkWiFi();
  }
  
  sensors.requestTemperatures();
  float temp = sensors.getTempCByIndex(0);
  
  float voltage = readPHVoltage(NORMAL_SAMPLES);
  float pH = (SLOPE * voltage) + OFFSET;
  
  if (pH < 0.0) pH = 0.0;
  if (pH > 14.0) pH = 14.0;
  
  int turbRaw = readFilteredTurbidity();
  float turbPercent = calculateTurbidity(turbRaw);
  
  float batteryVoltage = readBatteryVoltage();
  float batteryPercent = getBatteryPercentage(batteryVoltage);
  
  checkAerator(temp, pH, turbPercent);
  updateAerator();
  
  if (millis() - lastDisplayTime >= DISPLAY_INTERVAL) {
    lastDisplayTime = millis();
    
    Serial.print("📊 ");
    Serial.print(temp, 1);
    Serial.print("°C | pH: ");
    Serial.print(pH, 1);
    Serial.print(" | Turbidity: ");
    Serial.print(turbPercent, 1);
    Serial.print("% | Battery: ");
    Serial.print(batteryVoltage, 2);
    Serial.print("V (");
    Serial.print(batteryPercent, 0);
    Serial.print("%) | Aerator: ");
    
    switch (aeratorState) {
      case AERATOR_IDLE:
        Serial.print("IDLE");
        break;
      case AERATOR_RUNNING:
        Serial.print("ON (");
        Serial.print((millis() - aeratorStartTime) / 1000);
        Serial.print("s)");
        break;
      case AERATOR_COOLDOWN_STATE:
        Serial.print("COOL (");
        Serial.print((millis() - aeratorCooldownStartTime) / 1000);
        Serial.print("s)");
        break;
    }
    Serial.println();
  }
  
  if (millis() - lastFirebaseTime >= FIREBASE_INTERVAL) {
    lastFirebaseTime = millis();
    
    if (WiFi.status() == WL_CONNECTED) {
      int aeratorRemaining = getAeratorRemainingSeconds();
      sendToFirebase(temp, pH, turbPercent, batteryPercent, aeratorRemaining);
    } else {
      Serial.println("⚠ WiFi disconnected - Skipping Firebase send");
    }
  }
  
  if (millis() - lastSheetsTime >= SHEETS_INTERVAL) {
    lastSheetsTime = millis();
    
    if (WiFi.status() == WL_CONNECTED) {
      sendToGoogleSheets(temp, pH, turbPercent);
    } else {
      Serial.println("⚠ WiFi disconnected - Skipping Google Sheets send");
    }
  }
  
  delay(50);
}

