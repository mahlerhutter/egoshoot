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
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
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
        document.getElementById('ammo-count').innerText = this.ammo;
        this.currentCooldown = this.shootCooldown;

        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;

        const dx = mouse.x - centerX;
        const dy = mouse.y - centerY;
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

        const dx = mouse.x - centerX;
        const dy = mouse.y - centerY;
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
        ctx.fillStyle = this.isOpen ? this.colorOpen : this.colorClosed;
        ctx.fillRect(this.x, this.y, this.width, this.height);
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
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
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

let lastTime = performance.now();

function gameLoop(time) {
    const dt = (time - lastTime) / 1000; // Delta time in seconds
    lastTime = time;

    // Build active colliders (walls + closed doors)
    const activeColliders = [...walls];
    const doorSolid = door1.getSolid();
    if (doorSolid) activeColliders.push(doorSolid);

    // Update
    player.update(dt, activeColliders, projectiles);

    // Terminal logic
    const prompt = document.getElementById('interaction-prompt');
    if (terminal1.checkProximity(player)) {
        activeTerminal = terminal1;
        prompt.classList.remove('hidden');
    } else {
        activeTerminal = null;
        prompt.classList.add('hidden');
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

    for (const wall of walls) {
        wall.draw(ctx);
    }

    door1.draw(ctx);
    terminal1.draw(ctx);

    for (const p of projectiles) {
        p.draw(ctx);
    }

    player.draw(ctx);

    requestAnimationFrame(gameLoop);
}

// Start loop
requestAnimationFrame(gameLoop);
