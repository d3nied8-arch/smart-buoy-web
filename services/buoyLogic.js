/**
 * Smart Buoy server-side validation and water-quality business logic.
 * Thresholds match the Smart Buoy fish cage monitoring rules:
 * - Safe Temperature: 25°C - 30°C
 * - Safe pH: 6.5 - 9.0
 * - Safe Turbidity: <= 75 NTU
 */

function parseOptionalNumber(value, fieldName, min, max, errors) {
    if (value === undefined || value === null || value === '') {
        return null;
    }

    const num = Number(value);
    if (!Number.isFinite(num)) {
        errors.push(`${fieldName} must be a valid number.`);
        return null;
    }
    if (num < min || num > max) {
        errors.push(`${fieldName} must be between ${min} and ${max}.`);
        return null;
    }
    return Number(num.toFixed(2));
}

/**
 * Validates incoming JSON payload for POST /api/items.
 * Accepts `title` (or `name`) and `notes` (or `description`) as required fields,
 * plus optional `observer`, `temperature`, `pH`, and `turbidity`.
 */
function validateItemPayload(payload) {
    const errors = [];

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return {
            valid: false,
            errors: ['Request body must be a JSON object.'],
            sanitized: null
        };
    }

    const rawTitle = payload.title ?? payload.name;
    const rawNotes = payload.notes ?? payload.description;
    const rawObserver = payload.observer ?? 'Field Operator';

    if (typeof rawTitle !== 'string' || rawTitle.trim().length < 2) {
        errors.push('title (or name) is required and must be at least 2 characters.');
    } else if (rawTitle.trim().length > 120) {
        errors.push('title must not exceed 120 characters.');
    }

    if (typeof rawNotes !== 'string' || rawNotes.trim().length < 2) {
        errors.push('notes (or description) is required and must be at least 2 characters.');
    } else if (rawNotes.trim().length > 500) {
        errors.push('notes must not exceed 500 characters.');
    }

    if (typeof rawObserver !== 'string' || rawObserver.trim().length === 0) {
        errors.push('observer must be a non-empty string if provided.');
    } else if (rawObserver.trim().length > 80) {
        errors.push('observer must not exceed 80 characters.');
    }

    const temperature = parseOptionalNumber(payload.temperature, 'temperature', -10, 60, errors);
    const pH = parseOptionalNumber(payload.pH, 'pH', 0, 14, errors);
    const turbidity = parseOptionalNumber(payload.turbidity, 'turbidity', 0, 1000, errors);

    if (errors.length > 0) {
        return { valid: false, errors, sanitized: null };
    }

    return {
        valid: true,
        errors: [],
        sanitized: {
            title: rawTitle.trim(),
            notes: rawNotes.trim(),
            observer: rawObserver.trim(),
            temperature,
            pH,
            turbidity
        }
    };
}

/**
 * Evaluates algae bloom risk & water quality score based on sensor inputs.
 */
function evaluateAlgaeRisk({ temperature, pH, turbidity }) {
    const alerts = [];
    let score = 100;
    let metricsProvided = 0;

    if (temperature !== null) {
        metricsProvided++;
        if (temperature < 25 || temperature > 30) {
            alerts.push(
                temperature > 30
                    ? `High water temperature (${temperature}°C) increases algae bloom growth`
                    : `Low water temperature (${temperature}°C) outside optimal range (25-30°C)`
            );
            score -= 30;
        }
    }

    if (pH !== null) {
        metricsProvided++;
        if (pH < 6.5 || pH > 9.0) {
            alerts.push(
                pH > 9.0
                    ? `Elevated pH (${pH}) indicates active algal photosynthesis`
                    : `Acidic pH (${pH}) outside safe fish cage range (6.5-9.0)`
            );
            score -= 35;
        }
    }

    if (turbidity !== null) {
        metricsProvided++;
        if (turbidity > 75) {
            alerts.push(`High turbidity (${turbidity} NTU) suggests dense suspended algae/sediment`);
            score -= 35;
        }
    }

    if (metricsProvided === 0) {
        return {
            riskLevel: 'INFO',
            waterQualityScore: null,
            alerts: [],
            recommendedAction: 'Manual observation logged (no sensor metrics attached).'
        };
    }

    const clampedScore = Math.max(0, score);
    let riskLevel = 'LOW';
    let recommendedAction = 'Water parameters optimal — continue normal monitoring.';

    if (alerts.length >= 2 || clampedScore < 50) {
        riskLevel = 'HIGH';
        recommendedAction = 'Activate aerator immediately and inspect fish cage for algae bloom.';
    } else if (alerts.length === 1) {
        riskLevel = 'MODERATE';
        recommendedAction = 'Monitor parameters closely and prepare aeration cycle.';
    }

    return {
        riskLevel,
        waterQualityScore: clampedScore,
        alerts,
        recommendedAction
    };
}

module.exports = {
    validateItemPayload,
    evaluateAlgaeRisk
};
