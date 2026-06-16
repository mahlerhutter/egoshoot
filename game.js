const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Input Handling
const keys = {
    w: false,
    a: false,
    s: false,
    d: false
};

const mouse = {
    x: 0,
    y: 0,
    down: false
};

window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key.toLowerCase())) {
        keys[e.key.toLowerCase()] = true;
    }

    if (e.key.toLowerCase() === 'e' && activeTerminal) {
        activeTerminal.interact();
    }
});

window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key.toLowerCase())) {
        keys[e.key.toLowerCase()] = false;
    }
});

let activeTerminal = null;

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});

canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouse.down = true;
});

canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
});

// AABB Collision utility
function isColliding(rect1, rect2) {
    return (
        rect1.x < rect2.x + rect2.width &&
        rect1.x + rect1.width > rect2.x &&
        rect1.y < rect2.y + rect2.height &&
        rect1.y + rect1.height > rect2.y
    );
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.dx = (Math.random() - 0.5) * 200;
        this.dy = (Math.random() - 0.5) * 200;
        this.life = 1.0; // 1 second
        this.color = color;
        this.size = Math.random() * 3 + 1;
    }

    update(dt) {
        this.x += this.dx * dt;
        this.y += this.dy * dt;
        this.life -= dt * 2; // fade out fast
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class Projectile {
    constructor(x, y, dx, dy) {
        this.x = x;
        this.y = y;
        this.dx = dx;
        this.dy = dy;
        this.speed = 800; // Fast travel time
        this.radius = 3;
        this.color = '#ff6600'; // Cyber Orange
        this.active = true;
    }

    update(dt) {
        this.x += this.dx * this.speed * dt;
        this.y += this.dy * this.speed * dt;
    }

    draw(ctx) {
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0; // reset
    }
}

class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 20;
        this.height = 20;
        this.speed = 200; // pixels per second
        this.color = '#e0e0e0';
        this.shootCooldown = 0.2; // Seconds between shots
        this.currentCooldown = 0;
        this.ammo = 15;
        this.maxAmmo = 15;
    }

    update(dt, walls, projectiles) {
        let dx = 0;
        let dy = 0;

        if (keys.w) dy -= this.speed * dt;
        if (keys.s) dy += this.speed * dt;
        if (keys.a) dx -= this.speed * dt;
        if (keys.d) dx += this.speed * dt;

        // Diagonal movement normalization
        if (dx !== 0 && dy !== 0) {
            const length = Math.sqrt(dx * dx + dy * dy);
            dx = (dx / length) * this.speed * dt;
            dy = (dy / length) * this.speed * dt;
        }

        // Horizontal Collision
        this.x += dx;
        for (const wall of walls) {
            if (isColliding(this, wall)) {
                if (dx > 0) this.x = wall.x - this.width;
                else if (dx < 0) this.x = wall.x + wall.width;
            }
        }

        // Vertical Collision
        this.y += dy;
        for (const wall of walls) {
            if (isColliding(this, wall)) {
                if (dy > 0) this.y = wall.y - this.height;
                else if (dy < 0) this.y = wall.y + wall.height;
            }
        }

        // Keep inside canvas
        this.x = Math.max(0, Math.min(canvas.width - this.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height - this.height, this.y));

        // Shooting
        if (this.currentCooldown > 0) {
            this.currentCooldown -= dt;
        }

        if (mouse.down && this.currentCooldown <= 0 && this.ammo > 0) {
            this.shoot(projectiles);
        }
    }

    shoot(projectiles) {
        this.ammo--;
        this.currentCooldown = this.shootCooldown;
        cameraShake = 5; // Start camera shake

        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;

        // Account for current camera shake offset when aiming
        const actualMouseX = mouse.x - currentShakeX;
        const actualMouseY = mouse.y - currentShakeY;

        const dx = actualMouseX - centerX;
        const dy = actualMouseY - centerY;
        const length = Math.sqrt(dx * dx + dy * dy);

        // Normalize direction
        const dirX = dx / length;
        const dirY = dy / length;

        projectiles.push(new Projectile(centerX, centerY, dirX, dirY));
    }

    draw(ctx) {
        // Draw Player Body
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // Draw Aim Direction Indicator
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;

        const actualMouseX = mouse.x - currentShakeX;
        const actualMouseY = mouse.y - currentShakeY;

        const dx = actualMouseX - centerX;
        const dy = actualMouseY - centerY;
        const length = Math.sqrt(dx * dx + dy * dy);

        if (length > 0) {
            const dirX = dx / length;
            const dirY = dy / length;
            ctx.strokeStyle = '#ff6600'; // Cyber Orange
            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(centerX + dirX * 20, centerY + dirY * 20); // Short line indicating where looking
            ctx.stroke();
        }

        // Diegetic Ammo UI next to player
        ctx.fillStyle = this.ammo > 5 ? '#00ff66' : '#ff0000'; // Green normal, red low
        ctx.font = '12px "Share Tech Mono", monospace';
        ctx.fillText(`AMMO ${this.ammo}`, this.x + this.width + 10, this.y + this.height);
    }
}

class Wall {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = '#333'; // Dark Grey for walls
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

class Door {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.colorClosed = '#ff0000'; // Red for closed
        this.colorOpen = 'rgba(0, 255, 102, 0.3)'; // Semi-transparent green for open
        this.isOpen = false;
    }

    draw(ctx) {
        if (this.isOpen) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00ff66';
        }
        ctx.fillStyle = this.isOpen ? this.colorOpen : this.colorClosed;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.shadowBlur = 0;
    }

    getSolid() {
        return this.isOpen ? null : { x: this.x, y: this.y, width: this.width, height: this.height };
    }
}

class Terminal {
    constructor(x, y, door) {
        this.x = x;
        this.y = y;
        this.width = 15;
        this.height = 15;
        this.door = door;
        this.color = '#00ff66'; // Neon Green
        this.interactionRadius = 50;
    }

    draw(ctx) {
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.shadowBlur = 0;
    }

    checkProximity(player) {
        const dx = (this.x + this.width / 2) - (player.x + player.width / 2);
        const dy = (this.y + this.height / 2) - (player.y + player.height / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        return dist <= this.interactionRadius;
    }

    interact() {
        this.door.isOpen = !this.door.isOpen;
        const netStatus = document.getElementById('net-status');
        if (this.door.isOpen) {
            netStatus.innerText = 'HACKED';
            netStatus.className = 'status-hacked';
        } else {
            netStatus.innerText = 'SECURE';
            netStatus.className = 'status-safe';
        }
    }
}

// Greybox Map Setup
const walls = [
    // Outer boundaries
    new Wall(0, 0, 800, 20),
    new Wall(0, 580, 800, 20),
    new Wall(0, 0, 20, 600),
    new Wall(780, 0, 20, 600),

    // Inner Map Geometry
    new Wall(200, 200, 20, 150),
    new Wall(200, 450, 20, 150),
    new Wall(200, 200, 200, 20),
    new Wall(500, 100, 200, 20),
    new Wall(500, 100, 20, 150),
];

const door1 = new Door(200, 350, 20, 100);
const terminal1 = new Terminal(240, 360, door1);

const player = new Player(100, 100);
const projectiles = [];
const particles = [];

let cameraShake = 0;
let currentShakeX = 0;
let currentShakeY = 0;

let lastTime = performance.now();

function gameLoop(time) {
    const dt = (time - lastTime) / 1000; // Delta time in seconds
    lastTime = time;

    // Camera Shake logic
    if (cameraShake > 0) {
        currentShakeX = (Math.random() - 0.5) * cameraShake;
        currentShakeY = (Math.random() - 0.5) * cameraShake;
        cameraShake -= dt * 30; // decay
    } else {
        currentShakeX = 0;
        currentShakeY = 0;
        cameraShake = 0;
    }

    // Build active colliders (walls + closed doors)
    const activeColliders = [...walls];
    const doorSolid = door1.getSolid();
    if (doorSolid) activeColliders.push(doorSolid);

    // Update
    player.update(dt, activeColliders, projectiles);

    // Terminal logic
    if (terminal1.checkProximity(player)) {
        activeTerminal = terminal1;
    } else {
        activeTerminal = null;
    }

    // Update Particles
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update(dt);
        if (particles[i].life <= 0) particles.splice(i, 1);
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.update(dt);

        // Remove if off screen
        if (p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) {
            p.active = false;
        } else {
            // Hit detection against walls and doors
            for (const wall of activeColliders) {
                if (p.x > wall.x && p.x < wall.x + wall.width &&
                    p.y > wall.y && p.y < wall.y + wall.height) {
                    p.active = false; // Destroy bullet
                    // Create Sparks
                    for (let j = 0; j < 10; j++) {
                        particles.push(new Particle(p.x, p.y, '#ff6600'));
                    }
                    break;
                }
            }
        }

        if (!p.active) {
            projectiles.splice(i, 1);
        }
    }

    // Draw
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(currentShakeX, currentShakeY);

    for (const wall of walls) {
        wall.draw(ctx);
    }

    door1.draw(ctx);
    terminal1.draw(ctx);

    // Diegetic Interaction Prompt
    if (activeTerminal && !door1.isOpen) {
        ctx.fillStyle = '#ff6600'; // Cyber Orange
        ctx.font = '14px "Share Tech Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('[E] HACK', activeTerminal.x + activeTerminal.width / 2, activeTerminal.y - 15);
        ctx.textAlign = 'left'; // Reset
    }

    for (const p of projectiles) {
        p.draw(ctx);
    }

    for (const pt of particles) {
        pt.draw(ctx);
    }

    player.draw(ctx);

    ctx.restore();

    requestAnimationFrame(gameLoop);
}

// Start loop
requestAnimationFrame(gameLoop);
