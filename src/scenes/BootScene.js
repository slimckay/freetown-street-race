class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Graphics generated in code for now
  }

  create() {
    this.scene.start('GameScene');
  }
}