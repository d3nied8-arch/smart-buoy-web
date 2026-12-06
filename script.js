// ============================================================
        // 🔥 FIREBASE CONFIGURATION
        // ============================================================
        const firebaseConfig = {
            apiKey: "AIzaSyBFWPNI-iPopdLk_5wVfm9W30bJE_wlV04",
            authDomain: "smart-buoy-cloud.firebaseapp.com",
            databaseURL: "https://smart-buoy-cloud-default-rtdb.asia-southeast1.firebasedatabase.app",
            projectId: "smart-buoy-cloud",
            storageBucket: "smart-buoy-cloud.firebasestorage.app",
            messagingSenderId: "910764547959",
            appId: "1:910764547959:web:e47b150aca93c7f7f54b72",
            measurementId: "G-96K31GW6EM"
        };

        firebase.initializeApp(firebaseConfig);
        const auth = firebase.auth();
        const database = firebase.database();


        // ============================================================
        // DOM References
        // ============================================================
        const authContainer = document.getElementById('authContainer');
        const mainDashboard = document.getElementById('mainDashboard');
        const authMessage = document.getElementById('authMessage');

        const loginEmail = document.getElementById('loginEmail');
        const loginPassword = document.getElementById('loginPassword');
        const loginBtn = document.getElementById('loginBtn');

        const registerName = document.getElementById('registerName');
        const registerEmail = document.getElementById('registerEmail');
        const registerPassword = document.getElementById('registerPassword');
        const registerConfirm = document.getElementById('registerConfirm');
        const registerBtn = document.getElementById('registerBtn');

        const displayName = document.getElementById('displayName');
        const userAvatar = document.getElementById('userAvatar');
        const toast = document.getElementById('toast');

        const authTitle = document.getElementById('authTitle');
        const authSubtitle = document.getElementById('authSubtitle');

        const settingsModal = document.getElementById('settingsModal');
        const adminLinksGroup = document.getElementById('adminLinksGroup');
        const manageUsersGroup = document.getElementById('manageUsersGroup');
        const settingsUserListContainer = document.getElementById('settingsUserListContainer');
        const userCountBadge = document.getElementById('userCountBadge');

        const historyModal = document.getElementById('historyModal');
        const historyContainer = document.getElementById('historyContainer');
        const recordCount = document.getElementById('recordCount');

        const HISTORY_STORAGE_KEY = 'bubbles_history_data';

        const statusModal = document.getElementById('statusModal');
        const modalIcon = document.getElementById('modalIcon');
        const modalTitle = document.getElementById('modalTitle');
        const modalMessage = document.getElementById('modalMessage');
        const modalButtonContainer = document.getElementById('modalButtonContainer');

        // ============================================================
        // STATUS POPUP
        // ============================================================
        function showStatusPopup(status, message, type = 'default') {
            modalButtonContainer.innerHTML = '';
            
            if (type === 'email_verification') {
                modalIcon.textContent = '📧';
                modalTitle.textContent = 'Verify Your Email';
                modalMessage.textContent = message;
                modalButtonContainer.innerHTML = `
                    <button class="modal-btn" onclick="closeStatusModal()">Got it!</button>
                `;
            } else if (type === 'email_unverified') {
                modalIcon.textContent = '📧';
                modalTitle.textContent = 'Email Not Verified';
                modalMessage.textContent = message;
                modalButtonContainer.innerHTML = `
                    <button class="modal-btn warning" onclick="resendVerificationEmail()">Resend Verification</button>
                    <button class="modal-btn" onclick="closeStatusModal()">Close</button>
                `;
            } else if (status === 'pending') {
                modalIcon.textContent = '⏳';
                modalTitle.textContent = 'Pending Approval';
                modalMessage.textContent = message;
                modalButtonContainer.innerHTML = `
                    <button class="modal-btn warning" onclick="closeStatusModal()">OK, I Understand</button>
                `;
            } else if (status === 'denied') {
                modalIcon.textContent = '🚫';
                modalTitle.textContent = 'Account Denied';
                modalMessage.textContent = message;
                modalButtonContainer.innerHTML = `
                    <button class="modal-btn danger" onclick="closeStatusModal()">OK</button>
                `;
            } else {
                modalIcon.textContent = '✅';
                modalTitle.textContent = 'Success';
                modalMessage.textContent = message;
                modalButtonContainer.innerHTML = `
                    <button class="modal-btn" onclick="closeStatusModal()">Continue</button>
                `;
            }
            
            statusModal.classList.add('active');
        }

        function closeStatusModal() {
            statusModal.classList.remove('active');
        }

        statusModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeStatusModal();
            }
        });

        // ============================================================
        // RESEND VERIFICATION EMAIL
        // ============================================================
        async function resendVerificationEmail() {
            try {
                const user = auth.currentUser;
                if (user) {
                    await user.reload();
                    if (user.emailVerified) {
                        showToast('✅ Email already verified! Please log in.');
                        closeStatusModal();
                        return;
                    }
                    await user.sendEmailVerification();
                    showToast('📧 Verification email resent! Please check your inbox and spam folder.');
                } else {
                    const email = loginEmail.value.trim();
                    if (email) {
                        const password = loginPassword.value.trim();
                        if (!password) {
                            showToast('❌ Please enter your password to resend verification.');
                            return;
                        }
                        const userCredential = await auth.signInWithEmailAndPassword(email, password);
                        await userCredential.user.sendEmailVerification();
                        await auth.signOut();
                        showToast('Verification email resent! Please check your inbox.');
                    } else {
                        showToast('❌ Please enter your email address.');
                    }
                }
            } catch (error) {
                console.error('Error resending verification:', error);
                showToast('❌ Error resending verification. Please try again.');
            }
        }

        // ============================================================
        // SETTINGS MODAL
        // ============================================================
        function openSettingsModal() {
            settingsModal.classList.add('active');
            document.getElementById('newDisplayName').value = displayName.textContent;
            loadRefreshIntervalIntoDropdown();
            if (auth.currentUser) {
                database.ref('users/' + auth.currentUser.uid).once('value').then(snap => {
                    const data = snap.val();
                    const role = data && data.role;
                    if (role === 'admin' || role === 'owner') {
                        loadSettingsUsers();
                    }
                });
            }
        }

        function closeSettingsModal() {
            settingsModal.classList.remove('active');
        }

        settingsModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeSettingsModal();
            }
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                closeSettingsModal();
            }
        });

        // ============================================================
        // FORGOT PASSWORD MODAL
        // ============================================================
        const forgotPasswordModal = document.getElementById('forgotPasswordModal');

        function openForgotPasswordModal() {
            forgotPasswordModal.classList.add('active');
            const typedEmail = loginEmail.value.trim();
            document.getElementById('forgotEmail').value = typedEmail;
        }

        function closeForgotPasswordModal() {
            forgotPasswordModal.classList.remove('active');
            document.getElementById('forgotEmail').value = '';
        }

        forgotPasswordModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeForgotPasswordModal();
            }
        });

        async function sendPasswordReset() {
            const email = document.getElementById('forgotEmail').value.trim();

            if (!email) {
                showToast('❌ Please enter your email address.');
                return;
            }

            if (!email.includes('@') || !email.includes('.')) {
                showToast('❌ Please enter a valid email address.');
                return;
            }

            try {
                await auth.sendPasswordResetEmail(email);
                closeForgotPasswordModal();
                showToast('📧 Reset link sent! Check your inbox and spam folder.');
            } catch (error) {
                console.error('Password reset error:', error);
                let message = 'Error sending reset email.';
                if (error.code === 'auth/user-not-found') {
                    message = '❌ No account found with this email.';
                } else if (error.code === 'auth/invalid-email') {
                    message = '❌ Invalid email address.';
                } else if (error.code === 'auth/too-many-requests') {
                    message = '❌ Too many requests. Please try again later.';
                }
                showToast(message);
            }
        }

        // ============================================================
        // LOGOUT (with confirmation)
        // ============================================================
        const logoutConfirmModal = document.getElementById('logoutConfirmModal');

        function openLogoutConfirm() {
            logoutConfirmModal.classList.add('active');
        }

        function closeLogoutConfirm() {
            logoutConfirmModal.classList.remove('active');
        }

        async function confirmLogout() {
            closeLogoutConfirm();
            try {
                await auth.signOut();
                showAuthScreen();
            } catch (error) {
                console.error('Logout error:', error);
            }
        }

        // Kept for compatibility with other calls (opens confirmation now)
        async function handleLogout() {
            openLogoutConfirm();
        }

        // Click outside to close
        logoutConfirmModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeLogoutConfirm();
            }
        });

        // Esc key to close
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                closeLogoutConfirm();
            }
        });

        // ============================================================
        // HISTORY MODAL
        // ============================================================
        function openHistoryModal() {
            historyModal.classList.add('active');
            loadHistory();
        }

        function closeHistoryModal() {
            historyModal.classList.remove('active');
        }

        historyModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeHistoryModal();
            }
        });

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                closeHistoryModal();
                closeForgotPasswordModal();
            }
        });

        // ============================================================
        // 📊 HISTORY FUNCTIONS
        // ============================================================
        function saveHistoryToStorage(historyData) {
            try {
                localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyData));
            } catch (e) {
                console.warn('Could not save history to localStorage:', e);
            }
        }

        function loadHistoryFromStorage() {
            try {
                const data = localStorage.getItem(HISTORY_STORAGE_KEY);
                if (data) {
                    return JSON.parse(data);
                }
            } catch (e) {
                console.warn('Could not load history from localStorage:', e);
            }
            return [];
        }

        function loadHistory() {
            const historyData = loadHistoryFromStorage();
            
            if (historyData.length === 0) {
                historyContainer.innerHTML = `
                    <div class="history-empty">
                        <span class="icon">📭</span>
                        No history data available yet.<br>
                        <small>Readings will appear here as they are collected.</small>
                    </div>
                `;
                recordCount.textContent = '0 entries';
                return;
            }

            historyData.sort((a, b) => b.timestamp - a.timestamp);
            renderHistory(historyData);
            recordCount.textContent = `${historyData.length} entries (last 20)`;
        }

        function renderHistory(items) {
            if (items.length === 0) {
                historyContainer.innerHTML = `
                    <div class="history-empty">
                        <span class="icon">📭</span>
                        No records found.
                    </div>
                `;
                return;
            }

            const displayItems = items.slice(0, 20);
            let html = '';
            
            displayItems.forEach((item, index) => {
                const temp = item.temperature || 0;
                const pH = item.pH || 0;
                const turbidity = item.turbidity || 0;
                const battery = item.battery || 0;
                
                let timeStr = 'Just now';
                let dateStr = '';
                
                if (item.timestamp) {
                    const time = new Date(item.timestamp);
                    if (!isNaN(time.getTime())) {
                        dateStr = time.toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                        });
                        timeStr = time.toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit'
                        });
                    }
                }

                const readingNum = index + 1;

                html += `
                    <div class="history-item">
                        <div class="time">#${readingNum} ${dateStr ? '📅 ' + dateStr + ' 🕐 ' : ''}${timeStr}</div>
                        <div class="values">
                            <span class="val temp">🌡️ ${typeof temp === 'number' ? temp.toFixed(1) : '0.0'}<span class="unit">°C</span></span>
                            <span class="val ph">🧪 ${typeof pH === 'number' ? pH.toFixed(2) : '0.00'}</span>
                            <span class="val turbidity">💧 ${typeof turbidity === 'number' ? turbidity.toFixed(1) : '0.0'}<span class="unit">NTU</span></span>
                            <span class="val battery">🔋 ${typeof battery === 'number' ? battery.toFixed(0) : '0'}<span class="unit">%</span></span>
                        </div>
                    </div>
                `;
            });

            historyContainer.innerHTML = html;
        }

        function clearHistory() {
            if (!confirm('Clear all history data from browser?')) return;
            localStorage.removeItem(HISTORY_STORAGE_KEY);
            loadHistory();
            showToast('🗑️ History cleared!');
        }

        // ============================================================
        // SEND TELEGRAM NOTIFICATION
        // ============================================================
        function sendTelegramNotification(message) {
            if (!TELEGRAM_BOT_TOKEN || TELEGRAM_BOT_TOKEN === 'YOUR_BOT_TOKEN') {
                console.log('⚠️ Telegram not configured. Skipping notification.');
                return;
            }

            const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
            
            fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    chat_id: TELEGRAM_CHAT_ID,
                    text: message,
                    parse_mode: 'HTML'
                })
            })
            .then(response => response.json())
            .then(data => {
                if (data.ok) {
                    console.log('✅ Telegram notification sent');
                } else {
                    console.error('❌ Telegram error:', data);
                }
            })
            .catch(error => {
                console.error('❌ Error sending Telegram notification:', error);
            });
        }

        // ============================================================
        // TOAST NOTIFICATION
        // ============================================================
        function showToast(message) {
            toast.textContent = message;
            toast.className = 'toast show';
            clearTimeout(toast._timeout);
            toast._timeout = setTimeout(() => {
                toast.className = 'toast';
            }, 3000);
        }

        // ============================================================
        // TAB SWITCHING
        // ============================================================
        function switchTab(tab) {
            document.querySelectorAll('.auth-tabs button').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
            hideMessage();

            if (tab === 'login') {
                document.querySelector('.auth-tabs button:first-child').classList.add('active');
                document.getElementById('loginForm').classList.add('active');
                authTitle.textContent = 'Project B.U.B.B.L.E.S';
                authSubtitle.textContent = 'An IoT-Based Smart Buoy for Algae Bloom Detection and Aeration in Fish Cage in Talisay, Batangas';
                authSubtitle.className = 'auth-subtitle';
            } else {
                document.querySelector('.auth-tabs button:last-child').classList.add('active');
                document.getElementById('registerForm').classList.add('active');
                authTitle.textContent = 'Create Account';
                authSubtitle.textContent = '';
                authSubtitle.className = 'auth-subtitle';
            }
        }

        // ============================================================
        // MESSAGE HANDLING
        // ============================================================
        function showMessage(text, type = 'error') {
            authMessage.textContent = text;
            authMessage.className = 'auth-message ' + type;
        }

        function hideMessage() {
            authMessage.className = 'auth-message';
            authMessage.textContent = '';
        }

        // ============================================================
        // PASSWORD SHOW/HIDE TOGGLE (Minimal SVG icons)
        // ============================================================
        const EYE_OPEN_SVG = `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
            </svg>
        `;

        const EYE_CLOSED_SVG = `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
                <line x1="1" y1="1" x2="23" y2="23"/>
            </svg>
        `;

        function togglePassword(inputId, btn) {
            const input = document.getElementById(inputId);
            if (!input) return;

            if (input.type === 'password') {
                input.type = 'text';
                btn.innerHTML = EYE_CLOSED_SVG;
            } else {
                input.type = 'password';
                btn.innerHTML = EYE_OPEN_SVG;
            }
        }

        // ============================================================
        // PASSWORD VALIDATION
        // ============================================================
        function validatePassword(password) {
            const errors = [];

            if (password.length < 8) {
                errors.push('at least 8 characters');
            }
            if (!/[A-Z]/.test(password)) {
                errors.push('1 uppercase letter (A-Z)');
            }
            if (!/[a-z]/.test(password)) {
                errors.push('1 lowercase letter (a-z)');
            }
            if (!/[0-9]/.test(password)) {
                errors.push('1 number (0-9)');
            }
            if (!/[!@#$%^&*()_\-+=\[\]{};:'",.<>\/?\\|`~]/.test(password)) {
                errors.push('1 special character (!@#$%^&*_-+= etc.)');
            }

            return {
                valid: errors.length === 0,
                errors: errors
            };
        }

        function getPasswordErrorMessage(errors) {
            return '❌ Password must contain: ' + errors.join(', ') + '.';
        }

        // ============================================================
        // GET USER INITIALS
        // ============================================================
        function getInitials(name) {
            if (!name) return '👤';
            const parts = name.trim().split(' ');
            if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
            return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
        }

        // ============================================================
        // UPDATE DISPLAY NAME
        // ============================================================
        async function updateDisplayName() {
            const newName = document.getElementById('newDisplayName').value.trim();
            
            if (!newName) {
                showToast('❌ Please enter a display name.');
                return;
            }

            const user = auth.currentUser;
            if (!user) {
                showToast('❌ You must be logged in.');
                return;
            }

            try {
                await user.updateProfile({ displayName: newName });
                await database.ref('users/' + user.uid).update({ name: newName });
                
                displayName.textContent = newName;
                userAvatar.textContent = getInitials(newName);
                document.getElementById('newDisplayName').value = '';
                showToast('✅ Display name updated successfully!');
            } catch (error) {
                console.error('Error updating display name:', error);
                showToast('❌ Error: ' + error.message);
            }
        }

        // ============================================================
        // CHANGE PASSWORD
        // ============================================================
        async function changePassword() {
            const currentPassword = document.getElementById('currentPassword').value;
            const newPassword = document.getElementById('newPassword').value;
            const confirmPassword = document.getElementById('confirmNewPassword').value;

            if (!currentPassword || !newPassword || !confirmPassword) {
                showToast('❌ Please fill in all password fields.');
                return;
            }

            const pwdCheck = validatePassword(newPassword);
            if (!pwdCheck.valid) {
                showToast(getPasswordErrorMessage(pwdCheck.errors));
                return;
            }

            if (newPassword !== confirmPassword) {
                showToast('❌ New passwords do not match.');
                return;
            }

            const user = auth.currentUser;
            if (!user) {
                showToast('❌ You must be logged in.');
                return;
            }

            try {
                const credential = firebase.auth.EmailAuthProvider.credential(
                    user.email,
                    currentPassword
                );
                await user.reauthenticateWithCredential(credential);
                await user.updatePassword(newPassword);
                
                document.getElementById('currentPassword').value = '';
                document.getElementById('newPassword').value = '';
                document.getElementById('confirmNewPassword').value = '';
                showToast('✅ Password changed successfully!');
            } catch (error) {
                console.error('Error changing password:', error);
                let message = 'Error changing password.';
                if (error.code === 'auth/wrong-password') {
                    message = '❌ Current password is incorrect.';
                } else if (error.code === 'auth/too-many-requests') {
                    message = '❌ Too many attempts. Please try again later.';
                } else if (error.code === 'auth/requires-recent-login') {
                    message = '❌ Please log out and log in again before changing password.';
                }
                showToast(message);
            }
        }

        // ============================================================
        // 👑 ADD ADMIN FUNCTION
        // ============================================================
        function promptAddAdmin() {
            const email = prompt('Enter the email of the user to make an admin:');
            if (!email) return;
            
            if (!email.includes('@') || !email.includes('.')) {
                showToast('❌ Please enter a valid email address.');
                return;
            }
            
            addAdminByEmail(email);
        }

        async function addAdminByEmail(email) {
            showToast('🔍 Searching for user: ' + email);
            
            try {
                const snapshot = await database.ref('users').once('value');
                const users = snapshot.val();
                let found = false;
                
                for (const uid in users) {
                    if (users[uid].email === email) {
                        found = true;
                        await database.ref('users/' + uid).update({
                            role: 'admin'
                        });
                        showToast('✅ ' + email + ' is now an admin!');
                        loadSettingsUsers();
                        break;
                    }
                }
                
                if (!found) {
                    showToast('❌ User not found: ' + email);
                }
            } catch (error) {
                console.error('Error adding admin:', error);
                showToast('❌ Error: ' + error.message);
            }
        }

        // ============================================================
        // LOAD USERS INSIDE SETTINGS (Admin Only)
        // ============================================================
        async function loadSettingsUsers() {
            settingsUserListContainer.innerHTML = `
                <div class="settings-user-loading">
                    <span class="spinner-small"></span> Loading users...
                </div>
            `;

            try {
                const snapshot = await database.ref('users').once('value');
                const users = snapshot.val();

                if (!users) {
                    settingsUserListContainer.innerHTML = `<div class="no-users-settings">No users found.</div>`;
                    userCountBadge.textContent = '0 users';
                    return;
                }

                const userArray = Object.keys(users).map(uid => ({
                    uid: uid,
                    ...users[uid]
                }));

                userArray.sort((a, b) => {
                    if (a.role === 'owner') return -1;
                    if (b.role === 'owner') return 1;
                    if (a.role === 'admin') return -1;
                    if (b.role === 'admin') return 1;
                    if (a.status === 'denied') return 1;
                    if (b.status === 'denied') return -1;
                    if (a.approved && !b.approved) return -1;
                    if (!a.approved && b.approved) return 1;
                    return (a.name || a.email).localeCompare(b.name || b.email);
                });

                const totalUsers = userArray.length;
                userCountBadge.textContent = totalUsers + ' users';

                let html = '<div class="settings-user-list">';

                for (const user of userArray) {
                    const isOwner = user.role === 'owner';
                    const isAdmin = user.role === 'admin';
                    const isStaff = isAdmin || isOwner;
                    const isApproved = user.approved === true;
                    const status = user.status || (isApproved ? 'approved' : 'pending');
                    const isCurrentUser = auth.currentUser && auth.currentUser.uid === user.uid;
                    const isEmailVerified = user.emailVerified === true;

                    let statusText, statusClass;
                    if (isOwner) {
                        statusText = 'Owner';
                        statusClass = 'owner';
                    } else if (isAdmin) {
                        statusText = 'Admin';
                        statusClass = 'admin';
                    } else if (status === 'denied') {
                        statusText = 'Denied';
                        statusClass = 'denied';
                    } else if (isApproved) {
                        statusText = 'Approved';
                        statusClass = 'approved';
                    } else {
                        statusText = 'Pending';
                        statusClass = 'pending';
                    }

                    const verificationBadge = isEmailVerified ? '✅' : '📧';

                    html += `
                        <div class="settings-user-item" data-uid="${user.uid}">
                            <div>
                                <div class="user-email-text">${verificationBadge} ${user.email} ${isCurrentUser ? '🔹' : ''}</div>
                                <div class="user-name-text">${user.name || 'No name'} ${isEmailVerified ? '' : ' (unverified)'}</div>
                            </div>
                            <span class="user-status ${statusClass}">${statusText}</span>
                            <div class="user-actions">
                    `;

                    
                    if (isCurrentUser === false && !isOwner) {
                        if (status === 'pending') {
                            html += `
                                <button class="btn-approve" onclick="approveUser('${user.uid}', this)">Approve</button>
                                <button class="btn-deny" onclick="denyUser('${user.uid}', this)">Deny</button>

                            `;
                        } else if (status === 'approved') {
                            html += `
                                <button class="btn-deny" onclick="denyUser('${user.uid}', this)">Deny</button>

                            `;
                        } else if (status === 'denied') {
                            html += `
                                <button class="btn-approve" onclick="approveUser('${user.uid}', this)">Approve</button>

                            `;
                        }
                    }
                    html += `
                            </div>
                        </div>
                    `;
                }

                html += '</div>';
                settingsUserListContainer.innerHTML = html;

            } catch (error) {
                console.error('Error loading users:', error);
                settingsUserListContainer.innerHTML = `
                    <div class="no-users-settings" style="color:#ef5350;">
                        ❌ Error loading users: ${error.message}
                    </div>
                `;
            }
        }

        // ============================================================
        // 👑 USER MANAGEMENT FUNCTIONS
        // ============================================================
        window.approveUser = async function(uid, btn) {
            if (!confirm('Approve this user?')) return;

            
            if(btn) {
                btn.dataset.orig = btn.innerHTML;
                btn.innerHTML = '...';
                btn.disabled = true;
            }
            
            if(btn) {
                btn.dataset.orig = btn.innerHTML;
                btn.innerHTML = '...';
                btn.disabled = true;
            }
            try {
                await database.ref('users/' + uid).update({
                    approved: true,
                    status: 'approved',
                    role: 'user'
                });
                showToast('✅ User approved successfully!');
                loadSettingsUsers();
            } catch (error) {
                console.error('Error approving user:', error);
                alert('Error: ' + error.message);
            }
        }

        window.denyUser = async function(uid, btn) {
            if (!confirm('Deny this user?')) return;

            try {
                await database.ref('users/' + uid).update({
                    approved: false,
                    status: 'denied',
                    role: 'denied'
                });
                showToast('🚫 User denied!');
                loadSettingsUsers();
            } catch (error) {
                console.error('Error denying user:', error);
                alert('Error: ' + error.message);
            }
        }

        // ============================================================
        // 🔁 TRANSFER OWNER (Owner Only, Password-Verified)
        // ============================================================
        async function promptTransferOwner() {
            const me = auth.currentUser;
            if (!me) {
                showToast('❌ You must be logged in.');
                return;
            }

            // 1) Verify the current user is really an Owner
            let myData;
            try {
                const snapMe = await database.ref('users/' + me.uid).once('value');
                myData = snapMe.val();
            } catch (err) {
                showToast('❌ Could not verify your role: ' + err.message);
                return;
            }

            if (!myData || myData.role !== 'owner') {
                showToast('❌ Only the current Owner can transfer ownership.');
                return;
            }

            // 2) Ask for the new owner's email
            const targetEmail = prompt('Enter the email of the NEW owner:');
            if (!targetEmail) return;

            const email = targetEmail.trim();
            if (!email.includes('@') || !email.includes('.')) {
                showToast('❌ Please enter a valid email address.');
                return;
            }

            if (email.toLowerCase() === (me.email || '').toLowerCase()) {
                showToast('❌ You are already the owner.');
                return;
            }

            // 3) Find the target user in the database
            let targetUid = null;
            let targetData = null;
            try {
                const snap = await database.ref('users').once('value');
                const users = snap.val() || {};
                for (const uid in users) {
                    if ((users[uid].email || '').toLowerCase() === email.toLowerCase()) {
                        targetUid = uid;
                        targetData = users[uid];
                        break;
                    }
                }
            } catch (err) {
                showToast('❌ Error searching users: ' + err.message);
                return;
            }

            if (!targetUid) {
                showToast('❌ No user found with that email.');
                return;
            }

            if (targetData.role === 'owner') {
                showToast('❌ That user is already an Owner.');
                return;
            }

            // 4) Confirm intent
            const confirmed = confirm(
                `Transfer ownership to:\n\n${email}\n\n` +
                `After transfer:\n• ${email} becomes the new Owner\n• You (${me.email}) become an Admin\n\n` +
                `Continue?`
            );
            if (!confirmed) return;

            // 5) Ask for current password (re-authenticate)
            const password = prompt('Enter YOUR CURRENT PASSWORD to confirm the transfer:');
            if (!password) {
                showToast('❌ Transfer cancelled.');
                return;
            }

            try {
                const credential = firebase.auth.EmailAuthProvider.credential(me.email, password);
                await me.reauthenticateWithCredential(credential);
            } catch (err) {
                console.error('Re-auth failed:', err);
                if (err.code === 'auth/wrong-password') {
                    showToast('❌ Incorrect password. Transfer cancelled.');
                } else if (err.code === 'auth/too-many-requests') {
                    showToast('❌ Too many attempts. Try again later.');
                } else {
                    showToast('❌ Verification failed: ' + err.message);
                }
                return;
            }

            // 6) Perform the transfer
            try {
                const updates = {};
                updates['users/' + targetUid + '/role'] = 'owner';
                updates['users/' + me.uid + '/role']     = 'admin';
                await database.ref().update(updates);

                showToast(`✅ Ownership transferred to ${email}. You are now an Admin.`);

                // Reload so the new role takes effect and the Owner-only buttons disappear
                setTimeout(() => {
                    window.location.reload();
                }, 1800);
            } catch (err) {
                console.error('Transfer failed:', err);
                showToast('❌ Transfer failed: ' + err.message);
            }
        }

        // ============================================================
        // 🔐 REGISTER HANDLER (WITH EMAIL VERIFICATION)
        // ============================================================
        async function handleRegister(e) {
            e.preventDefault();
            hideMessage();

            const name = registerName.value.trim();
            const email = registerEmail.value.trim();
            const password = registerPassword.value.trim();
            const confirm = registerConfirm.value.trim();

            if (!name || !email || !password || !confirm) {
                showMessage('Please fill in all fields.', 'error');
                return false;
            }

            if (/\d/.test(name)) {
                showMessage('Full Name cannot contain numbers.', 'error');
                return false;
            }

            if (/[^a-zA-Z\s\.\-]/.test(name)) {
                showMessage('Full Name can only contain letters, spaces, periods, and hyphens.', 'error');
                return false;
            }

            if (!name || !email || !password || !confirm) {
                showMessage('Please fill in all fields.', 'error');
                return false;
            }

            if (password !== confirm) {
                showMessage('Passwords do not match.', 'error');
                return false;
            }

            const pwdCheck = validatePassword(password);
            if (!pwdCheck.valid) {
                showMessage(getPasswordErrorMessage(pwdCheck.errors), 'error');
                return false;
            }

            registerBtn.disabled = true;
            registerBtn.textContent = 'Creating account...';

            try {
                const userCredential = await auth.createUserWithEmailAndPassword(email, password);
                const user = userCredential.user;

                await user.updateProfile({ displayName: name });

                const existingUsersSnap = await database.ref('users').once('value');
                const isFirstUser = !existingUsersSnap.exists();

                await database.ref('users/' + user.uid).set({
                    email: user.email,
                    name: name,
                    approved: isFirstUser,
                    status: isFirstUser ? 'approved' : 'pending',
                    ...(isFirstUser ? { role: 'owner' } : {}),
                    emailVerified: false,
                    registeredAt: firebase.database.ServerValue.TIMESTAMP
                });

                await user.sendEmailVerification();

                await auth.signOut();

                registerBtn.disabled = false;
                registerBtn.textContent = 'Create Account';

                const pendingMsg = isFirstUser
                    ? `✅ Registration successful! As the first user, your account has Owner access.\n\n📧 We've sent a verification email to ${email}.\n\n📌 Click the link in your inbox (or spam folder), then sign in.`
                    : `✅ Registration successful!\n\n We've sent a verification email to ${email}.\n\n📌 Please check your inbox (and spam folder) and click the verification link.\n\n⏳ Your account will be pending approval until you verify your email.`;

                showStatusPopup('pending', pendingMsg, 'email_verification');

                registerName.value = '';
                registerEmail.value = '';
                registerPassword.value = '';
                registerConfirm.value = '';

                setTimeout(() => {
                    switchTab('login');
                    loginEmail.value = email;
                }, 1000);

            } catch (error) {
                console.error('Registration error:', error);
                let message = 'Registration failed. Please try again.';
                if (error.code === 'auth/email-already-in-use') message = 'This email is already registered.';
                if (error.code === 'auth/invalid-email') message = 'Please enter a valid email address.';
                if (error.code === 'auth/weak-password') message = 'Password is too weak. Use at least 8 characters with uppercase, lowercase, number, and special character.';
                if (error.code === 'auth/too-many-requests') message = 'Too many attempts. Please try again later.';
                showMessage(message, 'error');
                registerBtn.disabled = false;
                registerBtn.textContent = 'Create Account';
            }

            return false;
        }

        // ============================================================
        // 🔐 LOGIN HANDLER (WITH EMAIL VERIFICATION CHECK + DB SYNC)
        // ============================================================
        async function handleLogin(e) {
            e.preventDefault();
            hideMessage();

            const email = loginEmail.value.trim();
            const password = loginPassword.value.trim();

            if (!email || !password) {
                showMessage('Please fill in all fields.', 'error');
                return false;
            }

            loginBtn.disabled = true;
            loginBtn.textContent = 'Signing in...';

            try {
                const userCredential = await auth.signInWithEmailAndPassword(email, password);
                const user = userCredential.user;

                await user.reload();

                if (!user.emailVerified) {
                    await auth.signOut();
                    loginBtn.disabled = false;
                    loginBtn.textContent = 'Sign In';
                    
                    showStatusPopup('pending',
                        `📧 Please verify your email address first!\n\nWe sent a verification email to ${email}.\n\n📌 Check your inbox (and spam folder) and click the verification link.\n\n🔄 After verifying, click "Resend Verification" if you need a new email.`,
                        'email_unverified'
                    );
                    
                    return false;
                }

                const snapshot = await database.ref('users/' + user.uid).once('value');
                const userData = snapshot.val();

                if (!userData) {
                    await database.ref('users/' + user.uid).set({
                        email: user.email,
                        name: user.displayName || email.split('@')[0],
                        approved: false,
                        status: 'pending',
                        emailVerified: true,
                        registeredAt: firebase.database.ServerValue.TIMESTAMP
                    });
                    
                    await auth.signOut();
                    loginBtn.disabled = false;
                    loginBtn.textContent = 'Sign In';
                    
                    showStatusPopup('pending', 'Your account is pending admin approval. Please wait for an administrator to approve your account.');
                    
                    return false;
                }

                if (userData.emailVerified !== true) {
                    try {
                        await database.ref('users/' + user.uid).update({ emailVerified: true });
                        console.log('📝 Synced emailVerified=true to database');
                    } catch (syncErr) {
                        console.warn('Could not sync emailVerified:', syncErr);
                    }
                }

                if (userData.status === 'denied') {
                    await auth.signOut();
                    loginBtn.disabled = false;
                    loginBtn.textContent = 'Sign In';
                    
                    showStatusPopup('denied', 'Your account has been denied. Please contact the administrator for assistance.');
                    
                    return false;
                }

                if (!userData.approved) {
                    await auth.signOut();
                    loginBtn.disabled = false;
                    loginBtn.textContent = 'Sign In';
                    
                    showStatusPopup('pending', 'Your account is pending admin approval. Please wait for an administrator to approve your account.');
                    
                    return false;
                }

                showMessage('Welcome back, ' + (userData.name || 'User') + '!', 'success');
                setTimeout(() => {
                    showDashboard(user);
                }, 500);

            } catch (error) {
                console.error('Login error:', error);
                let message = 'Login failed. Please try again.';
                if (error.code === 'auth/user-not-found') message = 'No account found with this email.';
                if (error.code === 'auth/wrong-password') message = 'Incorrect password. Please try again.';
                if (error.code === 'auth/invalid-email') message = 'Please enter a valid email address.';
                if (error.code === 'auth/too-many-requests') message = 'Too many attempts. Please try again later.';
                if (error.code === 'auth/user-disabled') message = 'This account has been disabled.';
                showMessage(message, 'error');
            }

            loginBtn.disabled = false;
            loginBtn.textContent = 'Sign In';
            return false;
        }

        // ============================================================
        // SHOW / HIDE SCREENS
        // ============================================================
        function showDashboard(user) {
            authContainer.style.display = 'none';
            mainDashboard.style.display = 'block';
            
            const name = user.displayName || user.email.split('@')[0];
            displayName.textContent = name;
            userAvatar.textContent = getInitials(name);
            
            document.getElementById('newDisplayName').value = name;
            
            database.ref('users/' + user.uid).once('value').then(snap => {
                const data = snap.val();
                const role = data && data.role;
                const isAdmin = role === 'admin' || role === 'owner';
                const isOwner = role === 'owner';

                // Admin + Owner see these
                manageUsersGroup.style.display = isAdmin ? 'block' : 'none';
                document.getElementById('refreshIntervalGroup').style.display = isAdmin ? 'block' : 'none';
                adminLinksGroup.style.display = isAdmin ? 'block' : 'none';

                // Only Owner sees the Firebase Database & Users console links + Transfer Owner
                const dbLink = document.getElementById('ownerDatabaseLink');
                const usersLink = document.getElementById('ownerUsersLink');
                const transferBtn = document.getElementById('transferOwnerBtn');
                if (dbLink)      dbLink.style.display      = isOwner ? 'inline-block' : 'none';
                if (usersLink)   usersLink.style.display   = isOwner ? 'inline-block' : 'none';
                if (transferBtn) transferBtn.style.display = isOwner ? 'inline-block' : 'none';
            });
            
            // Reset loading overlay for a fresh session
            pageLoadedAt = Date.now();
            showLoadingOverlay();

            fetchData();
            listenToRefreshInterval();
            startCountdownTicker();
            if (typeof loadCloudObservations === 'function') {
                loadCloudObservations();
            }
        }

        function showAuthScreen() {
            authContainer.style.display = 'block';
            mainDashboard.style.display = 'none';
            loginEmail.value = '';
            loginPassword.value = '';
            registerName.value = '';
            registerEmail.value = '';
            registerPassword.value = '';
            registerConfirm.value = '';
            hideMessage();
            switchTab('login');
        }

        // ============================================================
        // GLOBAL DASHBOARD REFRESH RATE (Firebase-driven)
        // ============================================================
        const DEFAULT_REFRESH = 10000;
        let currentRefreshInterval = DEFAULT_REFRESH;
        let refreshIntervalId = null;
        let refreshListenerAttached = false;

        function startRefreshLoop(interval) {
            if (refreshIntervalId !== null) {
                clearInterval(refreshIntervalId);
                refreshIntervalId = null;
            }
            currentRefreshInterval = interval;
            refreshIntervalId = setInterval(fetchData, interval);
            console.log(`⏱ Dashboard refresh set to ${interval / 1000}s`);
        }

        function listenToRefreshInterval() {
            if (refreshListenerAttached) return;
            refreshListenerAttached = true;

            database.ref('settings/refreshInterval').on('value', snap => {
                let val = parseInt(snap.val(), 10);
                if (isNaN(val) || val < 1000) val = DEFAULT_REFRESH;

                if (val !== currentRefreshInterval || refreshIntervalId === null) {
                    startRefreshLoop(val);
                }

                const sel = document.getElementById('refreshIntervalSelect');
                if (sel) sel.value = String(val);
            }, err => {
                console.warn('Could not load refresh interval:', err);
                if (refreshIntervalId === null) {
                    startRefreshLoop(DEFAULT_REFRESH);
                }
            });
        }

        function loadRefreshIntervalIntoDropdown() {
            database.ref('settings/refreshInterval').once('value').then(snap => {
                let val = parseInt(snap.val(), 10);
                if (isNaN(val) || val < 1000) val = DEFAULT_REFRESH;
                const sel = document.getElementById('refreshIntervalSelect');
                if (sel) sel.value = String(val);
            }).catch(() => {
                const sel = document.getElementById('refreshIntervalSelect');
                if (sel) sel.value = String(DEFAULT_REFRESH);
            });
        }

        async function saveRefreshInterval() {
            const sel = document.getElementById('refreshIntervalSelect');
            const interval = parseInt(sel.value, 10);

            if (!interval || interval < 1000) {
                showToast('❌ Invalid refresh interval.');
                return;
            }

            try {
                await database.ref('settings/refreshInterval').set(interval);
                showToast(`✅ Global refresh rate set to ${interval / 1000}s`);
            } catch (error) {
                console.error('Error saving refresh interval:', error);
                showToast('❌ Error: ' + error.message);
            }
        }

        // ============================================================
        // SENSOR DATA FETCHING
        // ============================================================
        const container = document.getElementById('data');
        const lastUpdateEl = document.getElementById('lastUpdate');
        let prevValues = {};

        // ============================================================
        // 🔌 OFFLINE DETECTION
        // ============================================================
        const STALE_THRESHOLD_MS = 15000;   // 15 seconds
        let lastChangeAt = 0;
        let lastPayloadHash = '';
        let isOffline = false;

        // ============================================================
        // ⏳ LOADING OVERLAY CONTROL
        // ============================================================
        let overlayDismissed = false;
        let pageLoadedAt = Date.now();

        function showLoadingOverlay() {
            const el = document.getElementById('loadingOverlay');
            if (el) {
                el.classList.remove('hidden');
                const title = el.querySelector('.loading-title');
                const subtitle = el.querySelector('.loading-subtitle');
                if (title) title.textContent = 'Connecting to ESP32...';
                if (subtitle) subtitle.textContent = 'Checking sensor status';
            }
            overlayDismissed = false;
        }

        function hideLoadingOverlay() {
            if (overlayDismissed) return;
            overlayDismissed = true;
            const el = document.getElementById('loadingOverlay');
            if (el) el.classList.add('hidden');
            console.log('✅ Loading overlay hidden');
        }

        function computePayloadHash(d) {
            return [
                d.temperature ?? 0,
                d.pH ?? 0,
                d.turbidity ?? 0,
                d.batteryPercentage ?? 0,
                d.aerator ?? 0,
                d.aeratorRemaining ?? 0,
                d.heartbeat ?? 0
            ].join('|');
        }

        // ============================================================
        // 🔄 Client-side countdown ticker
        // ============================================================
        let countdownBaselineSeconds = 0;
        let countdownBaselineAt = 0;
        let countdownRunning = false;
        let countdownState = 'idle';
        let countdownTickerId = null;

        function getFirebaseUrl() {
            return `https://smart-buoy-cloud-default-rtdb.asia-southeast1.firebasedatabase.app/sensor_data.json`;
        }

        function startCountdownTicker() {
            if (countdownTickerId !== null) return;
            countdownTickerId = setInterval(() => {
                // === Countdown tick ===
                const el = document.getElementById('aerator-countdown-value');
                if (el && countdownRunning) {
                    const elapsedSec = Math.floor((Date.now() - countdownBaselineAt) / 1000);
                    let remaining = countdownBaselineSeconds - elapsedSec;
                    if (remaining < 0) remaining = 0;
                    el.textContent = formatMMSS(remaining);
                }

                // === Staleness check every tick ===
                if (lastChangeAt > 0) {
                    const now = Date.now();
                    const stale = (now - lastChangeAt) > STALE_THRESHOLD_MS;
                    if (stale && !isOffline) {
                        console.log('🔴 ESP32 offline (detected by ticker)');
                        isOffline = true;
                        updateConnectionStatus(true);
                    }
                }

                // === Dismiss overlay if grace period expired and we haven't heard from ESP32 ===
                if (!overlayDismissed && (Date.now() - pageLoadedAt) > STALE_THRESHOLD_MS) {
                    console.log('⌛ Ticker: grace period expired — hiding loading overlay');
                    if (!isOffline && lastChangeAt > 0) {
                        isOffline = true;
                        updateConnectionStatus(true);
                    }

                    const overlay = document.getElementById('loadingOverlay');
                    if (overlay) {
                        const title = overlay.querySelector('.loading-title');
                        const subtitle = overlay.querySelector('.loading-subtitle');
                        if (title) title.textContent = 'ESP32 Not Responding';
                        if (subtitle) subtitle.textContent = 'Showing last known data';
                    }
                    setTimeout(hideLoadingOverlay, 800);
                }
            }, 1000);
        }

        function stopCountdownTicker() {
            if (countdownTickerId !== null) {
                clearInterval(countdownTickerId);
                countdownTickerId = null;
            }
        }

        function syncCountdownTicker(aeratorRemainingSeconds, aeratorState) {
            countdownBaselineSeconds = Math.max(0, Math.floor(aeratorRemainingSeconds || 0));
            countdownBaselineAt = Date.now();
            countdownState = aeratorState;
            countdownRunning = (countdownBaselineSeconds > 0);

            if (countdownRunning) {
                startCountdownTicker();
            }
        }

        function updateConnectionStatus(offline) {
            const badge = document.getElementById('statusBadge');
            const dot = document.getElementById('statusDot');
            const text = document.getElementById('statusText');

            if (offline) {
                if (badge) badge.classList.add('offline');
                if (text) text.textContent = 'OFFLINE';
                if (container) container.classList.add('offline');
                if (lastUpdateEl) {
                    lastUpdateEl.classList.add('offline');
                    const secs = Math.round((Date.now() - lastChangeAt) / 1000);
                    lastUpdateEl.innerHTML = `<span>●</span> ESP32 offline — last data ${secs}s ago`;
                }
                // Hide aerator card when offline
                const aeratorCard = document.querySelector('.aerator-card');
                if (aeratorCard) aeratorCard.classList.add('hidden');
            } else {
                if (badge) badge.classList.remove('offline');
                if (text) text.textContent = 'LIVE';
                if (container) container.classList.remove('offline');
                if (lastUpdateEl) {
                    lastUpdateEl.classList.remove('offline');
                }
                // Show aerator card when online
                const aeratorCard = document.querySelector('.aerator-card');
                if (aeratorCard) aeratorCard.classList.remove('hidden');
            }
        }

        function formatTime() {
            const date = new Date();
            return date.toLocaleTimeString('en-US', { 
                hour: '2-digit', 
                minute: '2-digit', 
                second: '2-digit' 
            });
        }

        function formatMMSS(totalSeconds) {
            const s = Math.max(0, Math.floor(totalSeconds || 0));
            const mm = Math.floor(s / 60);
            const ss = s % 60;
            return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
        }

        function getTrend(current, previous) {
            if (previous === undefined || previous === null) return { text: '—', class: 'stable' };
            const diff = current - previous;
            if (Math.abs(diff) < 0.01) return { text: '—', class: 'stable' };
            const sign = diff > 0 ? '+' : '';
            const arrow = diff > 0 ? '↗' : '↘';
            return { text: `${arrow} ${sign}${diff.toFixed(1)}`, class: diff > 0 ? 'up' : 'down' };
        }

        function getCardStatus(value, type) {
            if (type === 'temp') {
                if (value < 25 || value > 30) return 'warning';
                return 'safe';
            }
            if (type === 'ph') {
                if (value < 6.5 || value > 9.0) return 'warning';
                return 'safe';
            }
            if (type === 'turbidity') {
                if (value > 75) return 'warning';
                return 'safe';
            }
            if (type === 'battery') {
                if (value < 20) return 'battery-low';
                if (value < 50) return 'battery-medium';
                return 'battery-good';
            }
            return 'safe';
        }

        function getBatteryStatus(percentage) {
            if (percentage < 20) return { text: '🔴 Critical', class: 'low' };
            if (percentage < 50) return { text: '🟡 Medium', class: 'medium' };
            return { text: '🟢 Good', class: 'good' };
        }

        function addToHistory(data) {
            const historyData = loadHistoryFromStorage();
            
            historyData.push({
                timestamp: Date.now(),
                temperature: data.temperature || 0,
                pH: data.pH || 0,
                turbidity: data.turbidity || 0,
                battery: data.batteryPercentage || 0
            });
            
            while (historyData.length > 20) {
                historyData.shift();
            }
            
            saveHistoryToStorage(historyData);
        }

        function renderData(data) {
            if (!data || typeof data !== 'object') {
                container.innerHTML = `<div style="text-align:center;color:#b0b8c4;padding:20px 0;font-size:13px;">⚠️ No data available</div>`;
                hideLoadingOverlay();
                return;
            }

            // ============ OFFLINE CHECK (with loading overlay control) ============
            const now = Date.now();
            const hash = computePayloadHash(data);

            if (hash !== lastPayloadHash && lastPayloadHash !== '') {
                lastPayloadHash = hash;
                lastChangeAt = now;

                if (isOffline) {
                    console.log('🟢 ESP32 came back online');
                    isOffline = false;
                    updateConnectionStatus(false);
                }

                if (!overlayDismissed) {
                    console.log('🎉 ESP32 confirmed alive — hiding loading overlay');
                    hideLoadingOverlay();
                }
            } else {
                if (lastPayloadHash === '') {
                    lastPayloadHash = hash;
                    lastChangeAt = now;
                } else {
                    if ((now - lastChangeAt) > STALE_THRESHOLD_MS) {
                        if (!isOffline) {
                            console.log('🔴 ESP32 offline (no data change for ' +
                                Math.round((now - lastChangeAt) / 1000) + 's)');
                            isOffline = true;
                            updateConnectionStatus(true);
                        }
                        if (!overlayDismissed) {
                            console.log('⌛ Grace period expired — hiding loading overlay (offline)');
                            hideLoadingOverlay();
                        }
                    }
                }
            }

            addToHistory(data);

            const temp = data.temperature ?? 0;
            const pH = data.pH ?? 0;
            const turbidity = data.turbidity ?? 0;
            const battery = data.batteryPercentage ?? 0;
            const aerator = data.aerator ?? 0;
            const aeratorRemaining = data.aeratorRemaining ?? 0;

            const tempTrend = getTrend(temp, prevValues.temperature);
            const phTrend = getTrend(pH, prevValues.pH);
            const turbidityTrend = getTrend(turbidity, prevValues.turbidity);

            const tempStatus = getCardStatus(temp, 'temp');
            const phStatus = getCardStatus(pH, 'ph');
            const turbidityStatus = getCardStatus(turbidity, 'turbidity');
            const batteryStatus = getCardStatus(battery, 'battery');
            const batteryInfo = getBatteryStatus(battery);

            // ===== Aerator status logic — simplified to ON / OFF =====
            let aeratorState = 'idle';
            let aeratorLabel = 'OFF';
            let aeratorStatusText = '⚪ Off';
            let aeratorTimeDisplay = '--:--';
            let aeratorProgress = 0;

            if (aerator === 1) {
                aeratorState = 'running';
                aeratorLabel = 'ON';
                aeratorStatusText = '🟢 Running';
                aeratorTimeDisplay = formatMMSS(aeratorRemaining);
                aeratorProgress = Math.max(0, Math.min(100, (aeratorRemaining / 120) * 100));
            } else {
                aeratorState = 'idle';
                aeratorLabel = 'OFF';
                aeratorStatusText = '⚪ Off';
                aeratorTimeDisplay = 'IDLE';
                aeratorProgress = 0;
            }

            // 🔄 Sync the smooth local countdown ticker (only runs when aerator is ON)
            syncCountdownTicker(aerator === 1 ? aeratorRemaining : 0, aeratorState);

            prevValues = { temperature: temp, pH: pH, turbidity: turbidity, battery: battery };

            container.innerHTML = `
                <div class="sensor-card">
                    <div class="sensor-header">
                        <span class="label">🌡️ Temperature</span>
                        <span class="card-badge ${tempStatus}">${tempStatus.toUpperCase()}</span>
                    </div>
                    <div class="value-row">
                        <span class="value">${temp.toFixed(1)}</span>
                        <span class="unit">°C</span>
                    </div>
                    <div class="trend ${tempTrend.class}">${tempTrend.text}</div>
                </div>

                <div class="sensor-card">
                    <div class="sensor-header">
                        <span class="label">🧪 pH Level</span>
                        <span class="card-badge ${phStatus}">${phStatus.toUpperCase()}</span>
                    </div>
                    <div class="value-row">
                        <span class="value">${pH.toFixed(2)}</span>
                    </div>
                    <div class="trend ${phTrend.class}">${phTrend.text}</div>
                </div>

                <div class="sensor-card">
                    <div class="sensor-header">
                        <span class="label">💧 Turbidity</span>
                        <span class="card-badge ${turbidityStatus}">${turbidityStatus.toUpperCase()}</span>
                    </div>
                    <div class="value-row">
                        <span class="value">${turbidity.toFixed(1)}</span>
                        <span class="unit">NTU</span>
                    </div>
                    <div class="trend ${turbidityTrend.class}">${turbidityTrend.text}</div>
                </div>

                <div class="battery-card">
                    <div class="battery-header">
                        <span class="label">🔋 Battery</span>
                        <span class="card-badge battery-${batteryStatus.replace('battery-', '')}">${batteryStatus.replace('battery-', '').toUpperCase()}</span>
                    </div>
                    <div class="battery-value-row">
                        <span class="value">${battery.toFixed(0)}</span>
                        <span class="unit">%</span>
                    </div>
                    <div class="battery-bar-container">
                        <div class="battery-bar-fill ${batteryInfo.class}" style="width: ${battery}%;"></div>
                    </div>
                    <div class="battery-status-text ${batteryInfo.class}">${batteryInfo.text}</div>
                </div>

                <div class="aerator-card">
                    <div class="aerator-header">
                        <span class="label">💨 Aerator</span>
                        <span class="card-badge aerator-${aeratorState}">${aeratorLabel}</span>
                    </div>
                    <div class="aerator-value-row">
                        <span class="value" id="aerator-countdown-value">${aeratorTimeDisplay}</span>
                    </div>
                    <div class="aerator-bar-container">
                        <div class="aerator-bar-fill ${aeratorState}" style="width: ${aeratorProgress}%;"></div>
                    </div>
                    <div class="aerator-status-text ${aeratorState}">${aeratorStatusText}</div>
                </div>
            `;

            // If ESP32 is offline, hide the aerator card (innerHTML was just rebuilt)
            if (isOffline) {
                const aeratorCard = document.querySelector('.aerator-card');
                if (aeratorCard) aeratorCard.classList.add('hidden');
            }
        }

        function fetchData() {
            const url = getFirebaseUrl();
            fetch(url)
                .then(response => {
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    return response.json();
                })
                .then(data => {
                    renderData(data);
                    if (!isOffline) {
                        lastUpdateEl.innerHTML = `<span class="live">●</span> Last update: ${formatTime()}`;
                    }
                })
                .catch(error => {
                    console.error('Error:', error);
                    container.innerHTML = `<div style="text-align:center;color:#ef5350;padding:20px 0;font-size:13px;">⚠️ Connection error<br><small style="color:#b0b8c4;font-size:11px;">${error.message}</small></div>`;
                });
        }

        // ============================================================
        // 🔥 AUTH STATE LISTENER
        // ============================================================
        auth.onAuthStateChanged(user => {
            if (user) {
                user.reload().then(() => {
                    if (!user.emailVerified) {
                        auth.signOut();
                        setTimeout(() => {
                            showStatusPopup('pending',
                                ` Please verify your email address first!\n\nWe sent a verification email to ${user.email}.\n\n📌 Check your inbox and spam folder.\n\nAfter verifying, please log in again.`,
                                'email_verification'
                            );
                        }, 500);
                        return;
                    }
                    
                    database.ref('users/' + user.uid).once('value').then(snapshot => {
                        const userData = snapshot.val();
                        
                        if (userData && userData.emailVerified !== true) {
                            database.ref('users/' + user.uid).update({ emailVerified: true })
                                .then(() => console.log('📝 Synced emailVerified=true to database (via listener)'))
                                .catch(err => console.warn('Could not sync emailVerified:', err));
                        }
                        
                        if (userData && userData.status === 'denied') {
                            auth.signOut();
                            setTimeout(() => {
                                showStatusPopup('denied', 'Your account has been denied. Please contact the administrator for assistance.');
                            }, 500);
                            return;
                        }
                        
                        if (userData && userData.approved) {
                            showDashboard(user);
                        } else if (userData && !userData.approved) {
                            auth.signOut();
                            setTimeout(() => {
                                showStatusPopup('pending', 'Your account is pending admin approval. Please wait for an administrator to approve your account.');
                            }, 500);
                        } else {
                            database.ref('users/' + user.uid).set({
                                email: user.email,
                                name: user.displayName || user.email.split('@')[0],
                                approved: false,
                                status: 'pending',
                                emailVerified: user.emailVerified,
                                registeredAt: firebase.database.ServerValue.TIMESTAMP
                            }).then(() => {
                                auth.signOut();
                                setTimeout(() => {
                                    showStatusPopup('pending', 'Your account is pending admin approval. Please wait for an administrator to approve your account.');
                                }, 500);
                            });
                        }
                    });
                }).catch(error => {
                    console.error('Error reloading user:', error);
                });
            } else {
                // Not logged in → hide loading overlay (show auth screen)
                hideLoadingOverlay();
                showAuthScreen();
            }
        });


// ============================================================
// QoL ADDITIONS (Search & Delete)
// ============================================================
window.filterUsers = function() {
    const query = document.getElementById('userSearchInput').value.toLowerCase();
    const users = document.querySelectorAll('.settings-user-item');
    users.forEach(user => {
        const text = user.innerText.toLowerCase();
        if (text.includes(query)) {
            user.style.display = 'flex';
        } else {
            user.style.display = 'none';
        }
    });
};

window.deleteUser = async function(uid, btn) {
    if (!confirm('Are you sure you want to completely remove this user?')) return;
    const originalText = btn.innerHTML;
    btn.innerHTML = '<span class="spinner-small" style="width:12px;height:12px;border-width:2px;display:inline-block;vertical-align:middle;"></span>';
    btn.disabled = true;
    try {
        await database.ref('users/' + uid).remove();
        showToast('🗑️ User data deleted! Check Firebase Auth to remove email completely.');
        loadSettingsUsers();
    } catch (error) {
        console.error('Error deleting user:', error);
        alert('Error: ' + error.message);
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
};

window.toggleMaintenance = async function(checkbox) {
    const isMaintenance = checkbox.checked;
    try {
        await database.ref('settings/maintenance_mode').set(isMaintenance);
        showToast(isMaintenance ? 'Maintenance mode enabled (logins paused).' : 'Maintenance mode disabled.');
    } catch (error) {
        alert('Error: ' + error.message);
        checkbox.checked = !isMaintenance;
    }
};


window.openManageUsersModal = function() {
    const modal = document.getElementById('manageUsersModal');
    if (modal) {
        modal.classList.add('active');
        // Load users when opening the modal if it's not already loaded or you want fresh data
        loadSettingsUsers(); 
    }
};

window.closeManageUsersModal = function() {
    const modal = document.getElementById('manageUsersModal');
    if (modal) {
        modal.classList.remove('active');
    }
};


window.deactivateAccount = async function() {
    if (!confirm('Are you absolutely sure you want to deactivate your account? This will permanently delete your data and login credentials. This action cannot be undone.')) {
        return;
    }
    
    const user = auth.currentUser;
    if (!user) return;

    try {
        // Delete from Realtime Database first
        await database.ref('users/' + user.uid).remove();
        
        // Then delete from Firebase Auth
        await user.delete();

        alert('Your account has been completely deactivated and deleted.');
        location.reload();
    } catch (error) {
        console.error('Error deactivating account:', error);
        if (error.code === 'auth/requires-recent-login') {
            alert('For security reasons, you must sign out and sign back in before you can deactivate your account.');
        } else {
            alert('Error: ' + error.message);
        }
    }
};

// ============================================================
// ☁️ CLOUD OBSERVATION LOGS (Express REST API -> Firebase RTDB)
// ============================================================
function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getApiBaseUrl() {
    if (window.location.protocol === 'file:') {
        return 'http://localhost:3000';
    }
    return '';
}

window.fillLiveSensorSnapshot = function() {
    if (!prevValues || prevValues.temperature === undefined) {
        showToast('⚠️ No live buoy readings loaded yet.');
        return;
    }

    const tempInput = document.getElementById('obsTemp');
    const phInput = document.getElementById('obsPh');
    const turbInput = document.getElementById('obsTurbidity');

    if (tempInput) tempInput.value = Number(prevValues.temperature).toFixed(1);
    if (phInput) phInput.value = Number(prevValues.pH).toFixed(2);
    if (turbInput) turbInput.value = Number(prevValues.turbidity).toFixed(1);
    showToast('📡 Live sensor values filled!');
};

window.loadCloudObservations = async function() {
    const listEl = document.getElementById('cloudLogsList');
    if (!listEl) return;

    listEl.innerHTML = '<div class="cloud-logs-empty">Loading saved observations...</div>';

    try {
        const res = await fetch(`${getApiBaseUrl()}/api/items`);
        const json = await res.json();

        if (!res.ok || !json.success) {
            throw new Error(json.error || `HTTP ${res.status}`);
        }

        const items = Array.isArray(json.data) ? json.data : [];
        if (items.length === 0) {
            listEl.innerHTML = '<div class="cloud-logs-empty">No cloud observations saved yet. Add one above!</div>';
            return;
        }

        listEl.innerHTML = items.map(item => {
            const risk = (item.riskLevel || 'INFO').toLowerCase();
            const safeRiskClass = ['low', 'moderate', 'high', 'info'].includes(risk) ? risk : 'info';
            const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleString() : '';

            const metricPills = [];
            if (item.temperature !== null && item.temperature !== undefined) {
                metricPills.push(`<span class="cloud-metric-pill">🌡️ ${escapeHtml(item.temperature)}°C</span>`);
            }
            if (item.pH !== null && item.pH !== undefined) {
                metricPills.push(`<span class="cloud-metric-pill">🧪 pH ${escapeHtml(item.pH)}</span>`);
            }
            if (item.turbidity !== null && item.turbidity !== undefined) {
                metricPills.push(`<span class="cloud-metric-pill">💧 ${escapeHtml(item.turbidity)} NTU</span>`);
            }
            if (item.waterQualityScore !== null && item.waterQualityScore !== undefined) {
                metricPills.push(`<span class="cloud-metric-pill">📊 Score ${escapeHtml(item.waterQualityScore)}/100</span>`);
            }

            return `
                <div class="cloud-log-card">
                    <div class="cloud-log-top">
                        <div class="cloud-log-title">${escapeHtml(item.title)}</div>
                        <div class="cloud-log-actions">
                            <span class="risk-badge risk-${safeRiskClass}">${escapeHtml(item.riskLevel || 'INFO')}</span>
                            <button type="button" class="cloud-log-delete" onclick="deleteCloudObservation('${escapeHtml(item.id)}')" title="Delete log">🗑️</button>
                        </div>
                    </div>
                    <div class="cloud-log-notes">${escapeHtml(item.notes)}</div>
                    ${metricPills.length > 0 ? `<div class="cloud-log-metrics">${metricPills.join('')}</div>` : ''}
                    ${item.recommendedAction ? `<div class="cloud-log-recommendation">💡 ${escapeHtml(item.recommendedAction)}</div>` : ''}
                    <div class="cloud-log-meta">
                        <span>👤 ${escapeHtml(item.observer || 'Field Operator')}</span>
                        <span>🕒 ${escapeHtml(dateStr)}</span>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading cloud observations:', error);
        listEl.innerHTML = `<div class="cloud-logs-empty" style="color:#c62828;">⚠️ Could not load cloud logs (${escapeHtml(error.message)}). Make sure the Express server is running.</div>`;
    }
};

window.submitCloudObservation = async function(e) {
    e.preventDefault();

    const titleEl = document.getElementById('obsTitle');
    const notesEl = document.getElementById('obsNotes');
    const tempEl = document.getElementById('obsTemp');
    const phEl = document.getElementById('obsPh');
    const turbEl = document.getElementById('obsTurbidity');
    const submitBtn = document.getElementById('obsSubmitBtn');

    const currentUser = auth.currentUser;
    const observerName = (currentUser && (currentUser.displayName || currentUser.email)) || 'Field Operator';

    const payload = {
        title: titleEl ? titleEl.value.trim() : '',
        notes: notesEl ? notesEl.value.trim() : '',
        observer: observerName
    };

    if (tempEl && tempEl.value !== '') payload.temperature = Number(tempEl.value);
    if (phEl && phEl.value !== '') payload.pH = Number(phEl.value);
    if (turbEl && turbEl.value !== '') payload.turbidity = Number(turbEl.value);

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving to Cloud DB...';
    }

    try {
        const res = await fetch(`${getApiBaseUrl()}/api/items`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (!res.ok || !json.success) {
            const detailMsg = Array.isArray(json.details) ? json.details.join(' ') : (json.error || `HTTP ${res.status}`);
            showToast(`❌ ${detailMsg}`);
            return false;
        }

        if (titleEl) titleEl.value = '';
        if (notesEl) notesEl.value = '';
        if (tempEl) tempEl.value = '';
        if (phEl) phEl.value = '';
        if (turbEl) turbEl.value = '';

        showToast('✅ Observation saved to Firebase Cloud DB!');
        await loadCloudObservations();
        fetchData();
    } catch (error) {
        console.error('Error submitting cloud observation:', error);
        showToast('❌ Could not reach Express API server.');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '☁️ Save Observation to Cloud DB';
        }
    }

    return false;
};

window.deleteCloudObservation = async function(id) {
    if (!id || !confirm('Delete this observation from the cloud database?')) return;

    try {
        const res = await fetch(`${getApiBaseUrl()}/api/items/${encodeURIComponent(id)}`, {
            method: 'DELETE'
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
            throw new Error(json.error || `HTTP ${res.status}`);
        }
        showToast('🗑️ Observation deleted.');
        await loadCloudObservations();
    } catch (error) {
        console.error('Error deleting observation:', error);
        showToast(`❌ ${error.message}`);
    }
};
