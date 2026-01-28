import React from 'react';

interface AudioVisualizerProps {
  isActive: boolean;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ isActive }) => {
  return (
    <div className={`flex items-center justify-center gap-1 h-8 ${isActive ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}>
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="w-1 bg-secondary rounded-full animate-wave"
          style={{
            height: '100%',
            animationDelay: `${i * 0.1}s`,
            animationDuration: '0.8s'
          }}
        />
      ))}
    </div>
  );
};

export default AudioVisualizer;