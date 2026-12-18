class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create() {
    this.cameras.main.setBackgroundColor('#1e3a2e');

    // Road
    this.road = this.add.rectangle(400, 300, 400, 3000, 0x2a2a2a);
    this.road.setOrigin(0.5, 0);

    // Lane line
    this.add.rectangle(400, 300, 4, 3000, 0xffdd44).setOrigin(0.5, 0);

    // Player car
    this.car = this.add.rectangle(400, 500, 40, 70, 0xff4444);
    this.physics.add.existing(this.car);
    this.car.body.setCollideWorldBounds(true);

    // Landmarks
    this.landmarks = [
      { y: -400, label: 'Central Market' },
      { y: -1200, label: 'National Stadium' },
      { y: -2200, label: 'Lumley Beach Road' }
    ];

    this.landmarks.forEach(l => {
      this.add.text(400, 300 + l.y, l.label, {
        fontSize: '20px',
        color: '#ffffff',
        backgroundColor: '#000000aa',
        padding: { x: 8, y: 4 }
      }).setOrigin(0.5);
    });

    // Obstacles
    this.obstacles = this.physics.add.group();
    for (let i = 0; i < 18; i++) {
      const obs = this.add.rectangle(
        250 + Math.random() * 300,
        -100 - i * 180,
        50, 50,
        Math.random() > 0.5 ? 0xd4a017 : 0x555555
      );
      this.physics.add.existing(obs);
      this.obstacles.add(obs);
    }

    this.physics.add.collider(this.car, this.obstacles);

    // Camera
    this.cameras.main.startFollow(this.car, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(80, 120);

    // HUD
    this.distanceText = this.add.text(20, 20, 'Distance: 0m', {
      fontSize: '18px', color: '#ffffff'
    }).setScrollFactor(0);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    this.startY = this.car.y;
  }

  update() {
    const speed = 320;
    const turn = 220;

    if (this.cursors.up.isDown || this.wasd.W.isDown) {
      this.car.body.setVelocityY(-speed);
    } else if (this.cursors.down.isDown || this.wasd.S.isDown) {
      this.car.body.setVelocityY(speed * 0.6);
    } else {
      this.car.body.setVelocityY(0);
    }

    if (this.cursors.left.isDown || this.wasd.A.isDown) {
      this.car.body.setVelocityX(-turn);
    } else if (this.cursors.right.isDown || this.wasd.D.isDown) {
      this.car.body.setVelocityX(turn);
    } else {
      this.car.body.setVelocityX(0);
    }

    // Keep on road
    if (this.car.x < 230) this.car.x = 230;
    if (this.car.x > 570) this.car.x = 570;

    const distance = Math.floor((this.startY - this.car.y) / 4);
    this.distanceText.setText(`Distance: ${Math.max(0, distance)}m`);

    if (this.car.y < -2500) {
      this.distanceText.setText('FINISH! Lumley Beach Road');
      this.car.body.setVelocity(0, 0);
    }
  }
}