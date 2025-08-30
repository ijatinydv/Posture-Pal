// This is the main application controller. It brings all the modules together.
document.addEventListener('DOMContentLoaded', () => {
    class PosturePalApp {
        constructor() {
            // Core state
            this.isMonitoring = false;
            this.isCalibrated = false;
            this.personalBaseline = null;
            this.personalShoulderOffset = null;
            this.currentAngle = null;
            this.smoothedAngle = null;
            this.currentOffset = null;
            this.smoothedOffset = null;
            this.isSlouchingDetected = false;
            this.lastSlouchAlert = 0;
            this.latestPose = null;
            this.isPageVisible = true;
            
            // Timers and intervals
            this.sessionTimer = null;
            this.eyeBreakTimer = null;
            this.calibrationTimer = null;
            this.calibrationDetectionLoop = null;

            // Gamification & Scoring
            this.goodPostureCounter = 0;
            this.slouchCounter = 0;
            this.slouchStartTime = null;
            this.longSlouchTriggered = false; // Prevents multiple stretch notifications
            this.wellnessScore = 0;
            this.currentLevel = 1;
            this.levels = [
                { level: 1, name: "Posture Novice", threshold: 0 },
                { level: 2, name: "Spine Squire", threshold: 100 },
                { level: 3, name: "Posture Apprentice", threshold: 250 },
                { level: 4, name: "Sit Straight Sentinel", threshold: 500 },
                { level: 5, name: "Alignment Ace", threshold: 1000 },
            ];
             this.stretches = [
                {
                    title: "Neck Rolls",
                    instructions: "Slowly tilt your head from side to side, holding for 5 seconds on each side.",
                    gif: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdWU5eTYzd3N5ZDI3b3RndXcwYmcyYjB4enY0b3E4ZzN2bWw2ZWhpZCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3oKIPavRPgJb2ySAy4/giphy.gif"
                },
                {
                    title: "Shoulder Shrugs",
                    instructions: "Raise your shoulders up to your ears, hold for 3 seconds, and then relax them down. Repeat 5 times.",
                    gif: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2YzbXo3eDF4cGQyYjFrYjRmM3E5ZGt2ZWVneWdicGlrcHhsc3hhbyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/3o6wNq9R3sA1j8d3s4/giphy.gif"
                },
                 {
                    title: "Torso Twists",
                    instructions: "While seated, gently twist your upper body to the left, hold for 10 seconds, then repeat on the right.",
                    gif: "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExemRjNXZsYTVoN3Fpd2FwNmp6dWIxZGh0Z2ZpZmhjcG91cGFjd2hmdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/l41lI4bBC4s22HeJa/giphy.gif"
                }
            ];
            this.achievements = [
                { id: 'perfectHour', title: 'Posture Perfect', desc: 'Hold good posture for 1 hour cumulatively.', unlocked: false, icon: '🏆' },
                { id: 'streakKeeper', title: 'Streak Keeper', desc: 'Use the app for 3 consecutive days.', unlocked: false, icon: '🗓️' },
                { id: 'straightArrow', title: 'The Straight Arrow', desc: 'Finish a session with a 95%+ posture score.', unlocked: false, icon: '🎯' }
            ];

            // Session tracking
            this.sessionStart = null;
            this.sessionData = { goodPostureTime: 0, slouchTime: 0, lastUpdateTime: null };
            
            // Modules
            this.ui = new UI();
            this.storage = new Storage();
            this.ai = new AI();

            this.initializeApp();
        }

        async initializeApp() {
            try {
                document.addEventListener("visibilitychange", () => {
                    this.isPageVisible = !document.hidden;
                });

                console.log('Initializing Posture Pal Web App...');
                this.ui.setupEventListeners(this);
                this.loadUserProgress();
                this.renderHistoricalChart();
                
                await this.ai.loadModel();
                await this.ui.initializeWebcam();

                this.ui.initializeChart();
                this.startUIUpdateLoop();
                
                this.startPoseDetectionLoop();
                this.startOnboardingTour();

                console.log('Web App initialization complete!');
            } catch (error) {
                console.error('Failed to initialize app:', error);
                this.ui.showError(error.message || 'Failed to initialize the application');
            }
        }

        loadUserProgress() {
            this.isCalibrated = this.storage.get('isCalibrated') || false;
            this.personalBaseline = this.storage.get('personalBaseline') || null;
            this.personalShoulderOffset = this.storage.get('personalShoulderOffset') || null;

            this.ui.updateSetting('eyeBreakToggle', this.storage.get('eyeBreakEnabled') !== false);
            this.ui.updateSetting('soundToggle', this.storage.get('soundEnabled') !== false);
            this.ui.updateSetting('tipsToggle', this.storage.get('tipsEnabled') !== false);

            this.wellnessScore = this.storage.get('wellnessScore') || 0;
            this.currentLevel = this.storage.get('currentLevel') || 1;
            
            const unlocked = this.storage.get('unlockedAchievements') || [];
            this.achievements.forEach(ach => {
                if (unlocked.includes(ach.id)) ach.unlocked = true;
            });
            this.ui.renderAchievements(this.achievements, this.storage.get('unlockedAchievements'));
            this.updateStreak();
            this.updateLevelUI();

            this.ui.updateStats({
                score: this.storage.get('postureScore') || 100,
                streak: this.storage.get('consecutiveDays') || 0,
                wellness: this.wellnessScore
            });
        }
        
        updateStreak() {
            const today = new Date().toDateString();
            const lastVisit = this.storage.get('lastVisitDate');
            let consecutiveDays = this.storage.get('consecutiveDays') || 0;

            if (lastVisit !== today) {
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                
                if (lastVisit === yesterday.toDateString()) {
                    consecutiveDays++;
                } else {
                    consecutiveDays = 1;
                }
                this.storage.set('lastVisitDate', today);
                this.storage.set('consecutiveDays', consecutiveDays);
            }
            if(consecutiveDays >= 3) this.unlockAchievement('streakKeeper');
        }

        renderHistoricalChart() {
            let history = this.storage.get('dailyHistory') || [];
            if (history.length === 0) {
                 history = [
                    { date: new Date(new Date().setDate(new Date().getDate() - 6)).toISOString(), score: 85 },
                    { date: new Date(new Date().setDate(new Date().getDate() - 5)).toISOString(), score: 88 },
                    { date: new Date(new Date().setDate(new Date().getDate() - 4)).toISOString(), score: 90 },
                    { date: new Date(new Date().setDate(new Date().getDate() - 3)).toISOString(), score: 87 },
                    { date: new Date(new Date().setDate(new Date().getDate() - 2)).toISOString(), score: 92 },
                    { date: new Date(new Date().setDate(new Date().getDate() - 1)).toISOString(), score: 95 },
                    { date: new Date(new Date().setDate(new Date().getDate() - 0)).toISOString(), score: 100 },
                ];
            }
            this.ui.initializeHistoricalChart(history);
        }

        startUIUpdateLoop() {
            setInterval(() => {
                this.ui.updateSessionTimer(this.isMonitoring, this.sessionStart);
                if (this.ui.elements.eyeBreakToggle.checked) {
                    this.ui.updateEyeBreakTimer(this.isMonitoring, this.nextEyeBreak);
                }
            }, 1000);
        }

        startPoseDetectionLoop() {
            const detect = async () => {
                if (this.isPageVisible && this.ai.detector && this.ui.elements.webcam.videoWidth > 0) {
                    const poses = await this.ai.estimatePoses(this.ui.elements.webcam);
                    if (poses && poses.length > 0) {
                        this.latestPose = poses[0];
                        
                        const rawAngle = this.ai.calculatePostureAngle(this.latestPose);
                        const rawOffset = this.ai.calculateShoulderHipOffset(this.latestPose);

                        if (rawAngle !== null) {
                            if (this.smoothedAngle === null) this.smoothedAngle = rawAngle;
                            else this.smoothedAngle = this.smoothedAngle * 0.9 + rawAngle * 0.1;
                            this.currentAngle = this.smoothedAngle;
                            this.ui.updateAngle(this.smoothedAngle);
                        }
                         if (rawOffset !== null) {
                            if (this.smoothedOffset === null) this.smoothedOffset = rawOffset;
                            else this.smoothedOffset = this.smoothedOffset * 0.9 + rawOffset * 0.1;
                            this.currentOffset = this.smoothedOffset;
                        }
                        
                        this.ui.drawSkeleton('poseCanvas', this.latestPose, this.ui.elements.webcam);
                        
                        if (this.isMonitoring) {
                            this.evaluatePosture();
                        }

                    } else {
                        this.latestPose = null;
                        this.ui.updateAngle(null);
                        if (this.isMonitoring) {
                            this.ui.updatePostureStatus('no-pose', 'Position yourself in the camera');
                        }
                    }
                }
                requestAnimationFrame(detect);
            };
            detect();
        }

        async toggleMonitoring() {
            if (this.isMonitoring) {
                this.stopMonitoring();
            } else {
                const permission = await Notification.requestPermission();
                if (permission !== 'granted') {
                     alert('Notification permission is required for slouch alerts. Please enable it in your browser settings.');
                }
                this.startMonitoring();
            }
        }

        startMonitoring() {
            if (!this.isCalibrated) {
                this.ui.openModal('calibrationModal');
                this.startCalibrationDetection();
                return;
            }
            this.sessionStart = Date.now();
            this.sessionData = { goodPostureTime: 0, slouchTime: 0, lastUpdateTime: Date.now() };
            this.ui.updateChart(this.sessionData);
            this.ui.updateStats({ score: 100 });

            this.isMonitoring = true;
            this.ui.updateMonitoringUI(true);
            if (this.ui.elements.eyeBreakToggle.checked) this.startEyeBreakCountdown();
        }

        stopMonitoring() {
            this.isMonitoring = false;
            this.ui.updateMonitoringUI(false);
            this.stopEyeBreakCountdown();
            this.saveSessionData();
        }

        evaluatePosture() {
            // Only require the angle and baseline to proceed.
    if (this.currentAngle === null || !this.personalBaseline) return;

    const angle = this.currentAngle;
    const angleSlouchThreshold = 8;
    
    // Start by assuming slouching is false.
    let isSlouching = false;

    // Check for slouching based on the angle.
    if (angle < this.personalBaseline - angleSlouchThreshold) {
        isSlouching = true;
    }

    // --- Optional: Check the offset only if all offset values are available ---
    if (this.currentOffset !== null && this.personalShoulderOffset !== null) {
        const offset = this.currentOffset;
        const offsetSlouchThreshold = 25;
        if (offset > this.personalShoulderOffset + offsetSlouchThreshold) {
            isSlouching = true;
        }
    }
            
            const now = Date.now();
            const timeDelta = this.isPageVisible ? (now - (this.sessionData.lastUpdateTime || now)) : 0;
            
            if (isSlouching) {
                this.slouchCounter += timeDelta;
                this.slouchStartTime = this.slouchStartTime || now;

                if (now - this.slouchStartTime >= 1000) { // Debounce for 1 second before showing UI change
                    this.ui.updatePostureStatus('slouching', 'Slouching detected');
                    this.ui.showLiveTips();
                }

                if (this.slouchCounter >= 30000) {
                    this.wellnessScore = Math.max(0, this.wellnessScore - 5);
                    this.slouchCounter = 0;
                }

                if (now - this.slouchStartTime >= 3000) {
                    if (!this.isSlouchingDetected) {
                        this.isSlouchingDetected = true;
                        this.triggerSlouchAlert();
                    }
                }

                if (now - this.slouchStartTime >= 60000 && !this.longSlouchTriggered) {
                     this.longSlouchTriggered = true;
                     this.triggerStretchNotification();
                }

                this.sessionData.slouchTime += timeDelta;

            } else {
                this.goodPostureCounter += timeDelta;
                this.slouchCounter = 0;
                this.slouchStartTime = null;
                this.longSlouchTriggered = false;

                if (this.isSlouchingDetected) {
                    this.isSlouchingDetected = false;
                }
                if(this.goodPostureCounter >= 60000){
                    this.wellnessScore += 10;
                    this.goodPostureCounter = 0;
                }
                this.sessionData.goodPostureTime += timeDelta;
                this.ui.updatePostureStatus('good', 'Great posture! 👍');
                this.ui.hideLiveTips();
            }

            this.ui.updateStats({ wellness: this.wellnessScore });
            this.storage.set('wellnessScore', this.wellnessScore);
            this.checkLevelUp();
            this.sessionData.lastUpdateTime = now;
            this.ui.updateChart(this.sessionData);
        }

        checkLevelUp() {
            let leveledUp = false;
            while (true) {
                const nextLevel = this.levels.find(l => l.level === this.currentLevel + 1);
                if (!nextLevel || this.wellnessScore < nextLevel.threshold) {
                    break;
                }
                this.currentLevel++;
                leveledUp = true;
            }
            if (leveledUp) {
                this.storage.set('currentLevel', this.currentLevel);
                const currentLevelData = this.levels.find(l => l.level === this.currentLevel);
                this.ui.showToast(`🎉 Level Up! You're now a ${currentLevelData.name}!`);
            }
            this.updateLevelUI();
        }
        
        updateLevelUI(){
            const currentLevelData = this.levels.find(l => l.level === this.currentLevel) || this.levels[this.levels.length - 1];
            const nextLevelData = this.levels.find(l => l.level === this.currentLevel + 1);
            this.ui.updateLevel({
                levelName: currentLevelData.name,
                currentXP: this.wellnessScore,
                xpForNext: nextLevelData ? nextLevelData.threshold : currentLevelData.threshold
            });
        }

        triggerSlouchAlert() {
            const now = Date.now();
            if (now - this.lastSlouchAlert < 5000) return;
            this.lastSlouchAlert = now;
            
            if (Notification.permission === 'granted') {
                new Notification('Posture Pal Alert!', {
                    body: 'Slouching detected. Please sit up straight.',
                    icon: 'icons/icon192.png'
                });
            }
            
            if (this.ui.elements.soundToggle.checked) this.ui.playSoundAlert();
        }

        triggerStretchNotification() {
            const randomStretch = this.stretches[Math.floor(Math.random() * this.stretches.length)];
            if (Notification.permission === 'granted') {
                new Notification('Time for a Micro-Break!', {
                    body: `You've been slouching for a minute. Try this: ${randomStretch.instructions}`,
                    icon: 'icons/icon192.png'
                });
            }
        }

        startEyeBreakCountdown() { 
            this.nextEyeBreak = Date.now() + 20 * 60 * 1000;
            if (navigator.serviceWorker.controller) {
                navigator.serviceWorker.controller.postMessage({ type: 'START_EYE_BREAK_TIMER', duration: 20 * 60 * 1000 });
            }
        }
        
        stopEyeBreakCountdown() { 
            this.nextEyeBreak = null;
            if (navigator.serviceWorker.controller) {
                navigator.serviceWorker.controller.postMessage({ type: 'STOP_EYE_BREAK_TIMER' });
            }
        }

        triggerEyeBreak() {
            if (!document.hidden) {
                this.ui.showEyeBreakModal();
            }
        }
        
        startCalibration() {
            this.ui.setCalibrationStep(2);
            let countdown = 5;
            this.ui.updateCalibrationCountdown(countdown);
            this.ui.speak(`Starting calibration in ${countdown}`, () => {
                 this.calibrationTimer = setInterval(() => {
                    countdown--;
                    this.ui.updateCalibrationCountdown(countdown);
                    if(countdown > 0) this.ui.speak(countdown.toString());
                    if (countdown <= 0) {
                        clearInterval(this.calibrationTimer);
                        this.measureBaseline();
                    }
                }, 1000);
            });
        }

        startCalibrationDetection() {
            const goodPostureThreshold = 130;
            
            if(this.calibrationDetectionLoop) clearInterval(this.calibrationDetectionLoop);
            this.calibrationDetectionLoop = setInterval(() => {
                let isGoodPosture = false;
                if (this.latestPose) {
                    this.ui.drawSkeleton('calibrationCanvas', this.latestPose, this.ui.elements.webcam);
                    if (this.currentAngle && this.currentAngle > goodPostureThreshold) {
                        isGoodPosture = true;
                    }
                }
                this.ui.updateSkeletonStatus(isGoodPosture);
            }, 100);
        }
        
        measureBaseline() {
            const goodPostureThreshold = 130;
            if (this.currentAngle === null || this.currentAngle < goodPostureThreshold) {
                this.ui.speak('Posture was not correct. Please sit up straight and try again.');
                this.ui.showError('Posture not correct. Try again.');
                this.ui.setCalibrationStep(1);
                clearInterval(this.calibrationTimer);
                return;
            }
            this.personalBaseline = this.currentAngle;
            this.storage.set('personalBaseline', this.personalBaseline);
            this.personalShoulderOffset = this.ai.calculateShoulderHipOffset(this.latestPose);
            this.storage.set('personalShoulderOffset', this.personalShoulderOffset);
            this.storage.set('isCalibrated', true);
            this.isCalibrated = true;
            this.ui.updateBaselineDisplay(this.personalBaseline);
            this.ui.setCalibrationStep(3);
            this.ui.speak("Calibration complete. Your personal baseline has been set.");
        }

        completeCalibration() {
            this.ui.closeModal('calibrationModal');
            this.ui.cancelSpeech();
            clearInterval(this.calibrationDetectionLoop);
            this.calibrationDetectionLoop = null;
            if (!this.isMonitoring) this.startMonitoring();
        }
        
        cancelCalibration() {
            this.ui.closeModal('calibrationModal');
            this.ui.cancelSpeech();
            clearInterval(this.calibrationDetectionLoop);
            clearInterval(this.calibrationTimer);
            this.calibrationDetectionLoop = null;
            this.calibrationTimer = null;
            this.ui.setCalibrationStep(1);
        }

        saveSessionData() {
            const totalTime = this.sessionData.goodPostureTime + this.sessionData.slouchTime;
            if (totalTime > 60000) { // Only save sessions longer than a minute
                const score = Math.round((this.sessionData.goodPostureTime / totalTime) * 100);
                this.storage.set('postureScore', score);
                this.ui.updateStats({ score: score });
                
                if (score >= 95) this.unlockAchievement('straightArrow');

                let totalGoodTime = this.storage.get('totalGoodPostureTime') || 0;
                totalGoodTime += this.sessionData.goodPostureTime;
                this.storage.set('totalGoodPostureTime', totalGoodTime);
                if (totalGoodTime >= 3600000) this.unlockAchievement('perfectHour');

                const today = new Date().toDateString();
                let history = this.storage.get('dailyHistory') || [];
                const todayEntry = history.find(e => new Date(e.date).toDateString() === today);
                if (todayEntry) {
                    todayEntry.score = Math.round((todayEntry.score + score) / 2); // Average for the day
                } else {
                    history.push({ date: new Date().toISOString(), score: score });
                }
                if(history.length > 7) history.shift();
                this.storage.set('dailyHistory', history);
                this.renderHistoricalChart(); // Re-render chart with new data
            }
        }

        unlockAchievement(id) {
            const achievement = this.achievements.find(a => a.id === id);
            if (achievement && !achievement.unlocked) {
                achievement.unlocked = true;
                const unlocked = this.storage.get('unlockedAchievements') || [];
                unlocked.push(id);
                this.storage.set('unlockedAchievements', unlocked);
                this.ui.renderAchievements(this.achievements, unlocked);
                this.ui.showToast(`🏆 Achievement Unlocked: ${achievement.title}`);
            }
        }

        resetProgress() {
            localStorage.clear();
            window.location.reload();
        }

        startOnboardingTour() {
            const hasToured = this.storage.get('hasCompletedTour');
            if (hasToured || typeof Shepherd === 'undefined') return;

            const tour = new Shepherd.Tour({
                useModalOverlay: true,
                defaultStepOptions: {
                    classes: 'shepherd-theme-dark',
                    scrollTo: true,
                    cancelIcon: { enabled: true }
                }
            });

            tour.addStep({
                title: 'Welcome to Posture Pal!',
                text: 'This quick tour will show you the main features.',
                buttons: [{ text: 'Next', action: tour.next }]
            });
            tour.addStep({
                title: 'Live Posture Feed',
                text: 'This is you! The AI will monitor your posture in real-time.',
                attachTo: { element: '#videoContainer', on: 'right' },
                buttons: [{ text: 'Next', action: tour.next }]
            });
             tour.addStep({
                title: 'Start Monitoring',
                text: 'Click here to start a session. But first, you need to calibrate.',
                attachTo: { element: '#toggleMonitoringBtn', on: 'bottom' },
                buttons: [{ text: 'Next', action: tour.next }]
            });
             tour.addStep({
                title: 'Your Dashboard',
                text: 'Keep an eye on your scores, level, and daily progress here.',
                attachTo: { element: '.stats-grid', on: 'left' },
                buttons: [{ text: 'Next', action: tour.next }]
            });
            tour.addStep({
                title: 'Ready to Go!',
                text: 'Click the "Calibrate Posture" button to set your baseline and get started. Enjoy!',
                attachTo: { element: '#calibrateBtn', on: 'top' },
                buttons: [{ text: 'Finish', action: tour.complete }]
            });

            tour.on('complete', () => {
                this.storage.set('hasCompletedTour', true);
            });

            tour.start();
        }
    }

    new PosturePalApp();
});

