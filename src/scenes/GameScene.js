class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    try {
      this._create();
    } catch (err) {
      console.error('[GameScene] create() failed:', err);
      this.showFatalError(err);
    }
  }

  showFatalError(err) {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x220000)
      .setScrollFactor(0).setDepth(9999);
    this.add.text(width / 2, height / 2 - 70, 'FATAL ERROR', {
      fontSize: '28px', color: '#ff5555', fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10000);
    this.add.text(width / 2, height / 2, String((err && err.message) || err), {
      fontSize: '14px', color: '#ffffff', align: 'center',
      wordWrap: { width: width - 40 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10000);
    this.add.text(width / 2, height / 2 + 100,
      'Open browser DevTools Console for full stack trace', {
        fontSize: '12px', color: '#aaaaaa',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(10000);
  }

  _create() {
    const MAP_SCALE = 2.5;
    const MAX_SPEED = 500;
    const ACCEL = 600;
    const REVERSE_MULT = 0.5;
    const STEER_RATE_DEG = 180;
    const DRAG_COAST = 0.995;
    const GRIP_NORMAL = 0.90;
    const GRIP_HANDBRAKE = 0.98;
    const BOOST_MULT = 1.7;
    const FUEL_DRAIN_RATE = 1.2;
    const FUEL_CAN_REFILL = 30;
    const TASK_TIME_LIMIT = 90;
    const SPRITE_FACING_OFFSET = Math.PI / 2;

    Object.assign(this, {
      MAX_SPEED, ACCEL, REVERSE_MULT, STEER_RATE_DEG,
      DRAG_COAST, GRIP_NORMAL, GRIP_HANDBRAKE, BOOST_MULT,
      FUEL_DRAIN_RATE, FUEL_CAN_REFILL, TASK_TIME_LIMIT,
      SPRITE_FACING_OFFSET,
    });

    this.heading = 0;
    this.fuel = 100;
    this.maxFuel = 100;
    this.score = 0;
    this.boostUntil = 0;
    this.isGameOver = false;
    this.currentHubId = null;
    this.task = null;

    const hasMap = this.textures.exists('freetown_map');
    let worldW = 2400;
    let worldH = 1600;

    if (hasMap) {
      const map = this.add.image(0, 0, 'freetown_map')
        .setOrigin(0, 0).setScale(MAP_SCALE).setDepth(0);
      worldW = map.displayWidth;
      worldH = map.displayHeight;
    } else {
      this.cameras.main.setBackgroundColor('#1e3a2e');
    }

    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.cameras.main.setBounds(0, 0, worldW, worldH);

    this.hubs = {
      cotton_tree: { name: 'Cotton Tree', x: worldW * 0.50, y: worldH * 0.48 },
      lumley:      { name: 'Lumley Beach Road', x: worldW * 0.16, y: worldH * 0.55 },
      stadium:     { name: 'National Stadium', x: worldW * 0.56, y: worldH * 0.72 },
      hillside:    { name: 'Hillside Switchbacks', x: worldW * 0.78, y: worldH * 0.25 },
    };

    Object.values(this.hubs).forEach((hub) => {
      this.add.text(hub.x, hub.y - 45, hub.name, {
        fontSize: '18px', color: '#ffffff', backgroundColor: '#000000aa',
        padding: { x: 8, y: 4 },
      }).setOrigin(0.5).setDepth(8);
    });

    const startX = worldW * 0.5;
    const startY = worldH * 0.5 + 220;

    let car = this.addFittedSprite(startX, startY, 'taxi', 95, false);
    if (!car) {
      car = this.add.rectangle(startX, startY, 60, 32, 0xff4444).setDepth(5);
      this.physics.add.existing(car, false);
      car.body.setSize(60, 32, true);
    }
    this.car = car;
    this.car.setDepth(5);
    this.car.body.setCollideWorldBounds(true);
    this.car.body.setBounce(0.15, 0.15);

    this.cameras.main.startFollow(this.car, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(90, 90);

    this.hudText = this.add.text(20, 20, '', {
      fontSize: '16px', color: '#ffffff', backgroundColor: '#00000088',
      padding: { x: 8, y: 4 },
    }).setScrollFactor(0).setDepth(20);

    this.fuelBarBg = this.add.rectangle(20, 48, 204, 14, 0x000000, 0.6)
      .setScrollFactor(0).setOrigin(0, 0).setDepth(20);
    this.fuelBar = this.add.rectangle(22, 50, 200, 10, 0xffcc00)
      .setScrollFactor(0).setOrigin(0, 0).setDepth(21);

    this.taskText = this.add.text(20, 70, '', {
      fontSize: '14px', color: '#ffff88', backgroundColor: '#00000088',
      padding: { x: 8, y: 4 },
    }).setScrollFactor(0).setDepth(20);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');
    this.keyP = this.input.keyboard.addKey('P');
    this.keyEsc = this.input.keyboard.addKey('ESC');
    this.keyR = this.input.keyboard.addKey('R');
    this.keySpace = this.input.keyboard.addKey('SPACE');

    this.startNextTask();
  }

  addFittedSprite(x, y, rawKey, targetSize, isStatic) {
    const cleanKey = this.textures.exists(rawKey + '_clean') ? rawKey + '_clean' : rawKey;
    if (!this.textures.exists(cleanKey)) return null;

    const sprite = this.add.sprite(x, y, cleanKey);
    const scale = targetSize / Math.max(sprite.width, sprite.height);
    sprite.setScale(scale);

    this.physics.add.existing(sprite, isStatic);
    sprite.body.setSize(sprite.width * 0.8, sprite.height * 0.8, true);

    return sprite;
  }

  startNextTask() {
    const ids = Object.keys(this.hubs);
    const options = this.currentHubId
      ? ids.filter((id) => id !== this.currentHubId)
      : ids;
    const toId = Phaser.Utils.Array.GetRandom(options);
    this.task = {
      to: toId, state: 'active',
      timeLimit: this.TASK_TIME_LIMIT, elapsed: 0,
      reward: { fuel: 30, score: 100 },
    };
  }

  updateTask(dt) {
    if (!this.task || this.task.state !== 'active') return;
    this.task.elapsed += dt;
    if (this.task.elapsed >= this.task.timeLimit) {
      this.task.state = 'failed';
      this.gameOver('Time expired — taxi fare lost');
      return;
    }
    const target = this.hubs[this.task.to];
    const dist = Phaser.Math.Distance.Between(this.car.x, this.car.y, target.x, target.y);
    if (dist < 100) {
      this.task.state = 'complete';
      this.fuel = Math.min(this.maxFuel, this.fuel + this.task.reward.fuel);
      this.score += this.task.reward.score;
      this.currentHubId = this.task.to;
      this.startNextTask();
    }
  }

  gameOver(reason) {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.physics.pause();
    this.add.text(400, 300, `GAME OVER\n${reason}\n\nPress R to restart`, {
      fontSize: '28px', color: '#ff4444', align: 'center',
      backgroundColor: '#000000cc', padding: { x: 20, y: 20 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(100);
  }

  update(time, delta) {
    const dt = delta / 1000;

    if (this.isGameOver) {
      if (Phaser.Input.Keyboard.JustDown(this.keyR)) this.scene.restart();
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyP) ||
        Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.scene.pause();
      this.scene.launch('PauseScene');
      return;
    }

    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const handbrake = this.keySpace.isDown;

    const throttle = (up ? 1 : 0) - (down ? 1 : 0);
    const steer = (right ? 1 : 0) - (left ? 1 : 0);

    const isBoosted = time < this.boostUntil;
    const accel = isBoosted ? this.ACCEL * this.BOOST_MULT : this.ACCEL;

    const fwdX = Math.cos(this.heading);
    const fwdY = Math.sin(this.heading);
    const rgtX = -fwdY;
    const rgtY = fwdX;

    const vx = this.car.body.velocity.x;
    const vy = this.car.body.velocity.y;

    let vF = vx * fwdX + vy * fwdY;
    let vR = vx * rgtX + vy * rgtY;
    const speed = Math.hypot(vx, vy);

    if (throttle > 0) vF += accel * dt;
    else if (throttle < 0) vF -= accel * this.REVERSE_MULT * dt;

    vF *= Math.pow(this.DRAG_COAST, dt * 60);
    vF = Phaser.Math.Clamp(vF, -this.MAX_SPEED * 0.5, this.MAX_SPEED);

    const grip = handbrake ? this.GRIP_HANDBRAKE : this.GRIP_NORMAL;
    vR *= Math.pow(grip, dt * 60);

    this.car.body.setVelocity(vF * fwdX + vR * rgtX, vF * fwdY + vR * rgtY);

    const speedFrac = Math.min(speed / this.MAX_SPEED, 1);
    this.heading += Phaser.Math.DegToRad(steer * this.STEER_RATE_DEG * speedFrac * dt);

    this.car.rotation = this.heading + this.SPRITE_FACING_OFFSET;

    if (speed > 10) {
      this.fuel = Math.max(0, this.fuel - this.FUEL_DRAIN_RATE * dt * speedFrac);
      if (this.fuel <= 0) { this.gameOver('Out of fuel'); return; }
    }

    this.updateTask(dt);

    const hubName = this.currentHubId ? this.hubs[this.currentHubId].name : 'Open road';
    this.hudText.setText(
      `Hub: ${hubName} | Score: ${this.score} | Fuel: ${Math.ceil(this.fuel)}`
    );
    this.fuelBar.width = 200 * (this.fuel / this.maxFuel);
    this.fuelBar.fillColor =
      this.fuel < 20 ? 0xff4444 : this.fuel < 50 ? 0xffaa00 : 0xffcc00;

    if (this.task && this.task.state === 'active') {
      const target = this.hubs[this.task.to];
      const remaining = Math.ceil(this.task.timeLimit - this.task.elapsed);
      this.taskText.setText(`TAXI → ${target.name} — ${remaining}s left`);
    } else {
      this.taskText.setText('');
    }
  }
}