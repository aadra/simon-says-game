import React, { useRef, useEffect, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as posenet from '@tensorflow-models/posenet';

// Updated gesture set
const gestures = [
  { emoji: '🖐️', name: 'raise_hand' },
  { emoji: '🤘', name: 'rock_horns' },
  { emoji: '👏', name: 'clap' }
];

export default function SimonSaysGame() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [net, setNet] = useState(null);
  const [currentGesture, setCurrentGesture] = useState(null);
  const [message, setMessage] = useState('Press Start to Play!');
  const [score, setScore] = useState(0);
  const [startTime, setStartTime] = useState(null);
  const [countdown, setCountdown] = useState(3);
  const [isCountingDown, setIsCountingDown] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [roundDelay, setRoundDelay] = useState(false); // Added to slow down rounds

  // Load PoseNet model
  useEffect(() => {
    const loadModel = async () => {
      const loadedNet = await posenet.load();
      setNet(loadedNet);
    };
    loadModel();
  }, []);

  // Start webcam
  useEffect(() => {
    const startCamera = async () => {
      if (navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;
      }
    };
    startCamera();
  }, []);

  // Draw detected keypoints on canvas
  const drawPose = (pose) => {
    const ctx = canvasRef.current.getContext('2d');
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

    pose.keypoints.forEach(point => {
      if (point.score > 0.5) {
        ctx.beginPath();
        ctx.arc(point.position.x, point.position.y, 5, 0, 2 * Math.PI);
        ctx.fillStyle = 'lime';
        ctx.fill();
      }
    });
  };

  // Gesture detection logic
  const checkGesture = (pose, gesture) => {
    if (!pose || !pose.keypoints) return false;
    const leftWrist = pose.keypoints.find(p => p.part === 'leftWrist');
    const rightWrist = pose.keypoints.find(p => p.part === 'rightWrist');
    const leftElbow = pose.keypoints.find(p => p.part === 'leftElbow');
    const rightElbow = pose.keypoints.find(p => p.part === 'rightElbow');
    const nose = pose.keypoints.find(p => p.part === 'nose');

    switch (gesture) {
      case 'raise_hand':
        // At least one hand raised above nose
        return leftWrist.position.y < nose.position.y || rightWrist.position.y < nose.position.y;

      case 'rock_horns':
        // Both hands raised and elbows bent like a rock horns gesture
        return (
          leftWrist.position.y < nose.position.y &&
          rightWrist.position.y < nose.position.y &&
          leftElbow.position.y > nose.position.y &&
          rightElbow.position.y > nose.position.y
        );

      case 'clap':
        // Hands very close together
        return (
          Math.abs(leftWrist.position.x - rightWrist.position.x) < 50 &&
          Math.abs(leftWrist.position.y - rightWrist.position.y) < 50
        );

      default:
        return false;
    }
  };

  // Main game loop
  useEffect(() => {
    if (!net || isCountingDown || !gameStarted || roundDelay) return;

    const interval = setInterval(async () => {
      if (!videoRef.current) return;

      const pose = await net.estimateSinglePose(videoRef.current, {
        flipHorizontal: false
      });

      drawPose(pose);

      if (currentGesture && checkGesture(pose, currentGesture.name)) {
        const reactionTime = (Date.now() - startTime) / 1000;
        setScore(prev => prev + Math.max(1000 - Math.floor(reactionTime * 500), 100));
        setMessage(`Good job! Reaction time: ${reactionTime.toFixed(2)}s`);

        // Slow down before starting the next round
        setRoundDelay(true);
        setTimeout(() => {
          setRoundDelay(false);
          startCountdown();
        }, 3000); // Wait 3 seconds between rounds
      }
    }, 200);

    return () => clearInterval(interval);
  }, [net, currentGesture, startTime, isCountingDown, gameStarted, roundDelay]);

  // Countdown before showing a gesture
  const startCountdown = () => {
    setIsCountingDown(true);
    setCountdown(3);
    setMessage('Get Ready!');

    let count = 3;
    const countdownInterval = setInterval(() => {
      count -= 1;
      setCountdown(count);

      if (count === 0) {
        clearInterval(countdownInterval);
        setIsCountingDown(false);
        const newGesture = gestures[Math.floor(Math.random() * gestures.length)];
        setCurrentGesture(newGesture);
        setMessage(`Do this gesture: ${newGesture.emoji}`);
        setStartTime(Date.now());
      }
    }, 1000);
  };

  const startGame = () => {
    setScore(0);
    setGameStarted(true);
    startCountdown();
  };

  return (
    <div style={{ textAlign: 'center', padding: '20px' }}>
      <h1>Simon Says: Emoji Edition 🎮</h1>
      <p>Score: {score}</p>
      <p style={{ fontSize: '20px' }}>{message}</p>

      {isCountingDown && <h2 style={{ fontSize: '48px' }}>{countdown}</h2>}

      {/* Show target emoji very clearly */}
      {currentGesture && !isCountingDown && (
        <div style={{ fontSize: '80px', marginBottom: '20px' }}>
          {currentGesture.emoji}
        </div>
      )}

      <div style={{ position: 'relative', width: '640px', height: '480px', margin: 'auto' }}>
        <video
          ref={videoRef}
          autoPlay
          style={{ position: 'absolute', top: 0, left: 0, width: '640px', height: '480px', borderRadius: '10px' }}
        />
        <canvas
          ref={canvasRef}
          width="640"
          height="480"
          style={{ position: 'absolute', top: 0, left: 0 }}
        />
      </div>

      <button
        onClick={startGame}
        style={{
          marginTop: '20px',
          padding: '10px 20px',
          backgroundColor: '#007BFF',
          color: 'white',
          border: 'none',
          borderRadius: '5px',
          cursor: 'pointer',
        }}
      >
        Start Game
      </button>
    </div>
  );
}
