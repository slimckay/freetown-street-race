const config = {
  type: Phaser.AUTO,
  width: 800,
  height: 600,
  parent: 'game',
  backgroundColor: '#1a2a1a',
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
    }
  },
  scene: [BootScene, GameScene, PauseScene]
};