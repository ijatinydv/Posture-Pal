// This module handles all direct interactions with the DOM.
class UI {
    constructor() {
        this.elements = this.initializeElements();
        this.postureChart = null;
        this.historicalChart = null;
        this.slouchAlertSound = new Audio('sounds/alert.mp3');
        this.currentBreakInterval = null;
        this.speechSynth = window.speechSynthesis;
    }

    initializeElements() {
        // A single place to reference all DOM elements
        return {
            headerStatusDot: document.getElementById('headerStatusDot'),
            headerStatusText: document.getElementById('headerStatusText'),
            toggleMonitoringBtn: document.getElementById('toggleMonitoringBtn'),
            toggleIcon: document.getElementById('toggleIcon'),
            toggleText: document.getElementById('toggleText'),
            webcam: document.getElementById('webcam'),
            poseCanvas: document.getElementById('poseCanvas'),
            videoBorder: document.getElementById('videoBorder'),
            postureStatus: document.getElementById('postureStatus'),
            statusIcon: document.getElementById('statusIcon'),
            statusMessage: document.getElementById('statusMessage'),
            liveTips: document.getElementById('liveTips'),
            tipText: document.getElementById('tipText'),
            angleValue: document.getElementById('angleValue'),
            calibrateBtn: document.getElementById('calibrateBtn'),
            guideBtn: document.getElementById('guideBtn'),
            postureScoreValue: document.getElementById('postureScoreValue'),
            streakValue: document.getElementById('streakValue'),
            sessionTime: document.getElementById('sessionTime'),
            wellnessScoreValue: document.getElementById('wellnessScoreValue'),
            levelName: document.getElementById('levelName'),
            levelXP: document.getElementById('levelXP'),
            levelProgressBar: document.getElementById('levelProgressBar'),
            eyeBreakTimer: document.getElementById('eyeBreakTimer'),
            timerProgress: document.getElementById('timerProgress'),
            eyeBreakToggle: document.getElementById('eyeBreakToggle'),
            soundToggle: document.getElementById('soundToggle'),
            tipsToggle: document.getElementById('tipsToggle'),
            resetProgressBtn: document.getElementById('resetProgressBtn'),
            achievementsBtn: document.getElementById('achievementsBtn'),
            achievementsModal: document.getElementById('achievementsModal'),
            closeAchievementsBtn: document.getElementById('closeAchievementsBtn'),
            achievementsList: document.getElementById('achievementsList'),
            calibrationModal: document.getElementById('calibrationModal'),
            eyeBreakModal: document.getElementById('eyeBreakModal'),
            guideModal: document.getElementById('guideModal'),
            startCalibrationBtn: document.getElementById('startCalibration'),
            cancelCalibrationBtn: document.getElementById('cancelCalibration'),
            completeCalibrationBtn: document.getElementById('completeCalibration'),
            calibrationCountdown: document.getElementById('calibrationCountdown'),
            calibrationCanvas: document.getElementById('calibrationCanvas'),
            skeletonStatus: document.getElementById('skeletonStatus'),
            skipBreakBtn: document.getElementById('skipBreak'),
            breakCompleteBtn: document.getElementById('breakComplete'),
            breakCountdown: document.getElementById('breakCountdown'),
            closeGuideBtn: document.getElementById('closeGuide'),
            baselineValue: document.getElementById('baselineValue'),
            postureChartCanvas: document.getElementById('postureChart'),
            historicalChartCanvas: document.getElementById('historicalChart'),
        };
    }

    setupEventListeners(app) {
        const elements = this.elements;
        if (elements.toggleMonitoringBtn) elements.toggleMonitoringBtn.addEventListener('click', () => app.toggleMonitoring());
        if (elements.calibrateBtn) elements.calibrateBtn.addEventListener('click', () => {
            this.openModal('calibrationModal');
            app.startCalibrationDetection();
            this.speak("Great! Hold this position, and press start calibration.");
        });
        if (elements.guideBtn) elements.guideBtn.addEventListener('click', () => this.openModal('guideModal'));
        if (elements.achievementsBtn) elements.achievementsBtn.addEventListener('click', () => this.openModal('achievementsModal'));
        if (elements.closeAchievementsBtn) elements.closeAchievementsBtn.addEventListener('click', () => this.closeModal('achievementsModal'));
        if (elements.resetProgressBtn) elements.resetProgressBtn.addEventListener('click', () => {
            // Replace window.confirm with a custom modal for better UX if possible
            const isConfirmed = confirm("Are you sure you want to reset all your progress? This cannot be undone.");
            if (isConfirmed) {
                app.resetProgress();
            }
        });

        // Settings
        if (elements.soundToggle) elements.soundToggle.addEventListener('change', (e) => app.storage.set('soundEnabled', e.target.checked));
        if (elements.tipsToggle) elements.tipsToggle.addEventListener('change', (e) => app.storage.set('tipsEnabled', e.target.checked));
        if (elements.eyeBreakToggle) elements.eyeBreakToggle.addEventListener('change', (e) => app.storage.set('eyeBreakEnabled', e.target.checked));

        // Modals
        if (elements.startCalibrationBtn) elements.startCalibrationBtn.addEventListener('click', () => app.startCalibration());
        if (elements.cancelCalibrationBtn) elements.cancelCalibrationBtn.addEventListener('click', () => app.cancelCalibration());
        
        // THE DEFINITIVE FIX: Add the event object and stop propagation
        if (elements.completeCalibrationBtn) elements.completeCalibrationBtn.addEventListener('click', (event) => {
            event.stopPropagation(); // This prevents the "ghost click"
            app.completeCalibration();
        });

        if (elements.skipBreakBtn) elements.skipBreakBtn.addEventListener('click', () => {
            this.closeModal('eyeBreakModal');
            if (this.currentBreakInterval) clearInterval(this.currentBreakInterval);
        });
        if (elements.breakCompleteBtn) elements.breakCompleteBtn.addEventListener('click', () => this.closeModal('eyeBreakModal'));
        if (elements.closeGuideBtn) elements.closeGuideBtn.addEventListener('click', () => this.closeModal('guideModal'));
        if (elements.closeStretchBtn) elements.closeStretchBtn.addEventListener('click', () => this.closeModal('stretchModal'));
    }

    async initializeWebcam() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: 640,
                    height: 480
                }
            });
            this.elements.webcam.srcObject = stream;
            return new Promise((resolve) => {
                this.elements.webcam.onloadedmetadata = () => {
                    this.elements.poseCanvas.width = this.elements.webcam.videoWidth;
                    this.elements.poseCanvas.height = this.elements.webcam.videoHeight;
                    this.elements.calibrationCanvas.width = this.elements.webcam.videoWidth;
                    this.elements.calibrationCanvas.height = this.elements.webcam.videoHeight;
                    resolve();
                };
            });
        } catch (error) {
            throw new Error('Webcam access was denied or is unavailable.');
        }
    }

    initializeChart() {
        if (this.elements.postureChartCanvas) {
            const ctx = this.elements.postureChartCanvas.getContext('2d');
            this.postureChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Good Posture', 'Slouching'],
                    datasets: [{
                        data: [100, 0],
                        backgroundColor: ['#22c55e', '#ef4444'],
                        borderColor: '#0f172a',
                        borderWidth: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }
            });
        }
    }

    initializeHistoricalChart(historyData) {
        const canvas = this.elements.historicalChartCanvas;
        if (!canvas) return;

        if (this.historicalChart) {
            this.historicalChart.destroy();
        }

        const ctx = canvas.getContext('2d');
        const labels = historyData.map(entry => {
            return new Date(entry.date).toLocaleDateString('en-US', {
                weekday: 'short'
            });
        });
        const scores = historyData.map(entry => entry.score);

        this.historicalChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Posture Score',
                    data: scores,
                    backgroundColor: 'rgba(34, 197, 94, 0.6)',
                    borderColor: 'rgba(34, 197, 94, 1)',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        },
                        ticks: {
                            color: '#94a3b8'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: '#94a3b8'
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }

    updateMonitoringUI(isMonitoring) {
        if (isMonitoring) {
            this.elements.headerStatusDot.className = 'status-dot active';
            this.elements.headerStatusText.textContent = 'Monitoring';
            this.elements.toggleMonitoringBtn.className = 'btn btn-primary stop';
            this.elements.toggleIcon.textContent = '⏸';
            this.elements.toggleText.textContent = 'Stop Monitoring';
        } else {
            this.elements.headerStatusDot.className = 'status-dot';
            this.elements.headerStatusText.textContent = 'Inactive';
            this.elements.toggleMonitoringBtn.className = 'btn btn-primary';
            this.elements.toggleIcon.textContent = '▶';
            this.elements.toggleText.textContent = 'Start Monitoring';
            this.updatePostureStatus('inactive', 'Ready to start');
            this.updateAngle(null);
        }
    }

    updatePostureStatus(status, message) {
        this.elements.statusMessage.textContent = message;
        const statusClasses = {
            good: 'good',
            slouching: 'slouching'
        };
        const iconMap = {
            good: '✅',
            slouching: '⚠️',
            'no-pose': '👁️'
        };
        this.elements.postureStatus.className = `posture-status ${statusClasses[status] || ''}`;
        this.elements.videoBorder.className = `video-border ${statusClasses[status] || ''}`;
        this.elements.statusIcon.textContent = iconMap[status] || '👤';
    }

    updateAngle(angle) {
        this.elements.angleValue.textContent = angle ? `${angle.toFixed(1)}°` : '--°';
    }

    drawSkeleton(canvasId, pose, videoElement) {
        const canvas = document.getElementById(canvasId);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

        if (!pose) return;

        const keypoints = pose.keypoints;
        const minConfidence = 0.3;
        const connections = [
            [5, 6],
            [5, 7],
            [7, 9],
            [6, 8],
            [8, 10],
            [5, 11],
            [6, 12],
            [11, 12],
            [11, 13],
            [13, 15],
            [12, 14],
            [14, 16],
            [0, 1],
            [0, 2],
            [1, 3],
            [2, 4]
        ];

        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 2;
        connections.forEach(([i, j]) => {
            const kp1 = keypoints[i],
                kp2 = keypoints[j];
            if (kp1.score > minConfidence && kp2.score > minConfidence) {
                ctx.beginPath();
                ctx.moveTo(kp1.x, kp1.y);
                ctx.lineTo(kp2.x, kp2.y);
                ctx.stroke();
            }
        });

        keypoints.forEach(keypoint => {
            if (keypoint.score > minConfidence) {
                ctx.fillStyle = '#f59e0b';
                ctx.beginPath();
                ctx.arc(keypoint.x, keypoint.y, 4, 0, 2 * Math.PI);
                ctx.fill();
            }
        });
    }

    updateChart(sessionData) {
        if (!this.postureChart) return;
        const total = sessionData.goodPostureTime + sessionData.slouchTime;
        if (total === 0) {
            this.postureChart.data.datasets[0].data = [100, 0];
        } else {
            const goodPercentage = (sessionData.goodPostureTime / total) * 100;
            const slouchPercentage = (sessionData.slouchTime / total) * 100;
            this.postureChart.data.datasets[0].data = [goodPercentage, slouchPercentage];
        }
        this.postureChart.update('none');
    }

    updateSessionTimer(isMonitoring, sessionStart) {
        if (!isMonitoring || !sessionStart) {
            this.elements.sessionTime.textContent = '00:00';
            return;
        }
        const elapsed = Date.now() - sessionStart;
        const minutes = Math.floor(elapsed / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);
        this.elements.sessionTime.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    updateEyeBreakTimer(isMonitoring, nextEyeBreak, onBreakTrigger) {
        if (!nextEyeBreak || !isMonitoring || !this.elements.eyeBreakToggle.checked) {
            this.elements.eyeBreakTimer.textContent = '20:00';
            this.elements.timerProgress.style.strokeDashoffset = '0';
            return;
        }
        const remaining = Math.max(0, nextEyeBreak - Date.now());
        const minutes = Math.floor(remaining / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);
        this.elements.eyeBreakTimer.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        const progress = (20 * 60 * 1000 - remaining) / (20 * 60 * 1000);
        const circumference = 2 * Math.PI * 45;
        this.elements.timerProgress.style.strokeDashoffset = circumference - (progress * circumference);
        if (remaining === 0) {
            onBreakTrigger();
        }
    }

    showError(message) {
        console.error(message);
        this.elements.statusMessage.textContent = message;
        this.elements.statusIcon.textContent = '❌';
        setTimeout(() => {
            this.elements.statusMessage.textContent = 'Ready to start';
            this.elements.statusIcon.textContent = '👤';
        }, 3000);
    }

    playSoundAlert() {
        this.slouchAlertSound.play().catch(e => console.warn("Audio play failed, likely needs user interaction first."));
    }

    showLiveTips() {
        if (!this.elements.tipsToggle.checked) return;
        const tips = ['Pull your shoulders back and down', 'Tuck your chin in slightly', 'Keep your ears over your shoulders'];
        this.elements.tipText.textContent = tips[Math.floor(Math.random() * tips.length)];
        this.elements.liveTips.style.display = 'flex';
    }

    hideLiveTips() {
        this.elements.liveTips.style.display = 'none';
    }

    openModal(modalId) {
        if (this.elements[modalId]) this.elements[modalId].style.display = 'flex';
    }
    closeModal(modalId) {
        if (this.elements[modalId]) this.elements[modalId].style.display = 'none';
    }

    setCalibrationStep(stepNum) {
        [1, 2, 3].forEach(n => {
            const stepEl = document.getElementById(`step${n}`);
            if (stepEl) {
                stepEl.classList.toggle('active', n === stepNum);
                stepEl.style.display = (n === stepNum) ? 'flex' : 'none';
            }
        });
        if (this.elements.startCalibrationBtn) this.elements.startCalibrationBtn.style.display = (stepNum === 1) ? 'inline-flex' : 'none';
        if (this.elements.completeCalibrationBtn) this.elements.completeCalibrationBtn.style.display = (stepNum === 3) ? 'inline-flex' : 'none';
    }

    updateCalibrationCountdown(value) {
        if (this.elements.calibrationCountdown) this.elements.calibrationCountdown.textContent = value;
    }

    updateSkeletonStatus(isGoodPosture) {
        if (!this.elements.skeletonStatus) return;
        this.elements.skeletonStatus.classList.toggle('detected', isGoodPosture);
        let text = isGoodPosture ? 'Great! Hold this position...' : 'Sit up straighter to begin...';
        this.elements.skeletonStatus.querySelector('.status-text').textContent = text;
        if (this.elements.startCalibrationBtn) this.elements.startCalibrationBtn.disabled = !isGoodPosture;
    }

    showEyeBreakModal() {
        this.openModal('eyeBreakModal');
        let countdown = 20;
        if (this.elements.breakCountdown) this.elements.breakCountdown.textContent = countdown;
        if (this.elements.breakCompleteBtn) this.elements.breakCompleteBtn.style.display = 'none';

        if (this.currentBreakInterval) clearInterval(this.currentBreakInterval);
        this.currentBreakInterval = setInterval(() => {
            countdown--;
            if (this.elements.breakCountdown) this.elements.breakCountdown.textContent = countdown;
            if (countdown <= 0) {
                clearInterval(this.currentBreakInterval);
                if (this.elements.breakCompleteBtn) this.elements.breakCompleteBtn.style.display = 'inline-flex';
                if (this.elements.breakCountdown) this.elements.breakCountdown.textContent = '✅';
            }
        }, 1000);
    }

    updateSetting(elementId, value) {
        if (this.elements[elementId]) this.elements[elementId].checked = value;
    }

    updateStats({
        score,
        streak,
        wellness
    }) {
        if (score !== undefined) this.elements.postureScoreValue.textContent = `${Math.round(score)}%`;
        if (streak !== undefined) this.elements.streakValue.textContent = streak;
        if (wellness !== undefined) this.elements.wellnessScoreValue.textContent = Math.round(wellness);
    }

    updateLevel({
        levelName,
        currentXP,
        xpForNext
    }) {
        if (this.elements.levelName) this.elements.levelName.textContent = levelName;
        if (this.elements.levelXP) this.elements.levelXP.textContent = `${Math.round(currentXP)} / ${xpForNext} XP`;
        if (this.elements.levelProgressBar) {
            const percentage = Math.min((currentXP / xpForNext) * 100, 100);
            this.elements.levelProgressBar.style.width = `${percentage}%`;
        }
    }

    updateBaselineDisplay(angle) {
        if (angle !== null) {
            this.elements.baselineValue.textContent = `${angle.toFixed(1)}°`;
        }
    }

    renderAchievements(achievements, unlockedIds) {
        const list = this.elements.achievementsList;
        if (!list) return;

        const unlocked = unlockedIds || [];
        list.innerHTML = '';
        achievements.forEach(ach => {
            const isUnlocked = unlocked.includes(ach.id);
            const li = document.createElement('li');
            li.className = `achievement-item ${isUnlocked ? 'unlocked' : ''}`;
            li.innerHTML = `
                <div class="achievement-icon">${ach.icon}</div>
                <div class="achievement-details">
                    <h4>${ach.title}</h4>
                    <p>${ach.description}</p>
                </div>
                <div class="achievement-status">
                    ${isUnlocked ? '<span>Unlocked</span>' : '<span class="lock-icon">🔒</span>'}
                </div>
            `;
            list.appendChild(li);
        });
    }

    showToast(message) {
        const toast = document.createElement('div');
        toast.className = 'toast show';
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.className = toast.className.replace('show', '');
            setTimeout(() => document.body.removeChild(toast), 500);
        }, 3000);
    }

    speak(text, onEndCallback) {
        if (!this.speechSynth || !this.elements.soundToggle.checked) {
            if (onEndCallback) onEndCallback();
            return;
        }
        this.cancelSpeech();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.onend = onEndCallback;
        this.speechSynth.speak(utterance);
    }

    cancelSpeech() {
        if (this.speechSynth) {
            this.speechSynth.cancel();
        }
    }
}

