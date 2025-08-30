// This module handles all AI-related logic.
class AI {
    constructor() {
        this.detector = null;
    }

    async loadModel() {
        try {
            console.log('Loading AI model...');
            if (typeof tf === 'undefined' || typeof poseDetection === 'undefined') {
                throw new Error('TensorFlow.js or Pose-Detection library not loaded.');
            }
            const model = poseDetection.SupportedModels.MoveNet;
            const detectorConfig = { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING };
            this.detector = await poseDetection.createDetector(model, detectorConfig);
            console.log('MoveNet model loaded successfully.');
        } catch (error) {
            console.error('AI Model Initialization failed:', error);
            throw new Error('Could not load the AI model.');
        }
    }

    async estimatePoses(videoElement) {
        if (!this.detector) {
            console.warn('Detector not initialized.');
            return null;
        }
        return await this.detector.estimatePoses(videoElement);
    }

    calculatePostureAngle(pose) {
        if (!pose || !pose.keypoints) return null;

        const { keypoints } = pose;
        // THE DEFINITIVE FIX: Lower the confidence threshold to be more forgiving.
        const minConfidence = 0.15; // Was 0.4

        // MoveNet Keypoint Indices:
        // 3: left_ear, 4: right_ear
        // 5: left_shoulder, 6: right_shoulder
        // 11: left_hip, 12: right_hip

        let ear = keypoints[3]; // left_ear
        let shoulder = keypoints[5]; // left_shoulder
        let hip = keypoints[11]; // left_hip

        // Fallback to the right side if the left side is not visible or confident.
        if (ear.score < minConfidence || shoulder.score < minConfidence || hip.score < minConfidence) {
            ear = keypoints[4]; // right_ear
            shoulder = keypoints[6]; // right_shoulder
            hip = keypoints[12]; // right_hip
        }

        // If neither side is confident, we can't calculate the angle.
        if (ear.score < minConfidence || shoulder.score < minConfidence || hip.score < minConfidence) {
            return null;
        }

        const shoulderToEar = { x: ear.x - shoulder.x, y: ear.y - shoulder.y };
        const shoulderToHip = { x: hip.x - shoulder.x, y: hip.y - shoulder.y };

        const dotProduct = shoulderToEar.x * shoulderToHip.x + shoulderToEar.y * shoulderToHip.y;
        const magA = Math.sqrt(shoulderToEar.x ** 2 + shoulderToEar.y ** 2);
        const magB = Math.sqrt(shoulderToHip.x ** 2 + shoulderToHip.y ** 2);

        if (magA === 0 || magB === 0) return null;
        const cosAngle = dotProduct / (magA * magB);
        const angleRad = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
        return (angleRad * 180) / Math.PI;
    }

    calculateShoulderHipOffset(pose) {
        if (!pose || !pose.keypoints) return null;

        const { keypoints } = pose;
        // THE DEFINITIVE FIX: Lower the confidence threshold here as well.
        const minConfidence = 0.15; // Was 0.4

        let shoulder = keypoints[5]; // left_shoulder
        let hip = keypoints[11]; // left_hip

        // Fallback to the right side.
        if (!shoulder || !hip || shoulder.score < minConfidence || hip.score < minConfidence) {
            shoulder = keypoints[6]; // right_shoulder
            hip = keypoints[12]; // right_hip
        }

        if (!shoulder || !hip || shoulder.score < minConfidence || hip.score < minConfidence) {
            return null;
        }

        // Return the horizontal difference
        return shoulder.x - hip.x;
    }
}

