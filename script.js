let score = 0, lives = 5, difficulty = 'Medium', isAnimating = false;
let gameState = 'AIMING', aimPos = 0, aimDir = 1, heightPos = 0, heightDir = 1.0, powerVal = 0, streak = 0;
let activeAbility = null;
let cooldowns = { curve: false, power: false, zigzag: false };
let unlocked = { curve: false, zigzag: false, power: false };

// SLOWED METER SPEEDS
const AIM_SPEED = 1.5, HEIGHT_SPEED = 1.8, POWER_SPEED = 1.2;

// --- CHALLENGE SYSTEM ---
let currentChallenges = [];
const challengePool = [
    { id: 'topBins', text: "Hit Top Bins", check: (h) => h > 85 },
    { id: 'streak3', text: "3 Goal Streak", check: (h, s) => s >= 3 },
    { id: 'hardWin', text: "Score on Hard", check: (h, s, d) => d === 'Hard' },
    { id: 'lowPower', text: "Low Power Goal", check: (h, s, d, p) => p < 40 }
];

function rotateChallenges() {
    let shuffled = [...challengePool].sort(() => 0.5 - Math.random());
    currentChallenges = shuffled.slice(0, 3).map(c => ({ ...c, completed: false }));
    renderChallenges();
}

function renderChallenges() {
    const list = document.getElementById('challenge-list');
    list.innerHTML = currentChallenges.map(c => `
        <div class="challenge ${c.completed ? 'completed' : ''}">${c.text} ${c.completed ? '✅' : '☐'}</div>
    `).join('');
}

function updateTimer() {
    const now = new Date();
    document.getElementById('time-left').innerText = `${59 - now.getMinutes()}:${(59 - now.getSeconds()).toString().padStart(2, '0')}`;
    if (now.getMinutes() === 0 && now.getSeconds() === 0) rotateChallenges();
}

rotateChallenges();
setInterval(updateTimer, 1000);

// --- EXPLOSION PARTICLES ---
function createExplosion(x, y) {
    const container = document.getElementById('particle-container');
    const colors = ['#ffeb3b', '#ff4081', '#00e5ff', '#76ff03', '#ffffff'];
    for (let i = 0; i < 25; i++) {
        const p = document.createElement('div');
        p.className = 'particle';
        p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        p.style.left = x + 'px'; p.style.top = y + 'px';
        container.appendChild(p);
        
        const angle = Math.random() * Math.PI * 2;
        const velocity = 2 + Math.random() * 6;
        let vx = Math.cos(angle) * velocity;
        let vy = Math.sin(angle) * velocity;
        let opac = 1;

        const move = setInterval(() => {
            x += vx; y += vy; opac -= 0.02;
            p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.opacity = opac;
            if (opac <= 0) { clearInterval(move); p.remove(); }
        }, 16);
    }
}

// --- CORE GAME LOOP ---
function meterLoop() {
    if (isAnimating) return requestAnimationFrame(meterLoop);
    if (gameState === 'AIMING') {
        aimPos += AIM_SPEED * aimDir;
        if (aimPos >= 100 || aimPos <= 0) aimDir *= -1;
        document.getElementById('aim-pointer').style.left = aimPos + "%";
    } else if (gameState === 'HEIGHT') {
        heightPos += HEIGHT_SPEED * heightDir;
        if (heightPos >= 100 || heightPos <= 0) heightDir *= -1;
        document.getElementById('height-pointer').style.left = heightPos + "%";
    } else if (gameState === 'POWER') {
        powerVal += POWER_SPEED;
        if (powerVal > 100) powerVal = 0;
        document.getElementById('power-fill').style.width = powerVal + "%";
    }
    requestAnimationFrame(meterLoop);
}
meterLoop();

function executeShot() {
    isAnimating = true;
    const ball = document.getElementById('ball');
    const goalie = document.getElementById('goalie');

    let targetX = 20 + (aimPos * 3.6); 
    let targetY = 160 - (heightPos * 1.5);
    let speed = (130 - powerVal) / 100;

    let goalieX = 50 + (Math.random() * 240);
    let goalieY = 40 + (Math.random() * 50);
    if (Math.random() < (difficulty === 'Hard' ? 0.95 : 0.6)) { 
        goalieX = targetX - 30; goalieY = targetY - 10; 
    }
    
    goalie.style.left = goalieX + "px"; goalie.style.top = goalieY + "px";

    ball.style.transition = `left ${speed}s linear, top ${speed}s linear, transform ${speed}s linear`;
    ball.style.left = (targetX - 15) + "px"; ball.style.top = targetY + "px";
    ball.style.transform = `scale(${0.4 + (heightPos/200)})`;

    setTimeout(() => {
        const hitKeeper = Math.abs(targetX - (goalieX + 30)) < 45 && Math.abs(targetY - (goalieY + 45)) < 55;
        const inNet = (targetX >= 50 && targetX <= 350) && (targetY >= 10 && targetY <= 120);

        if (hitKeeper) {
            lives--; streak = 0; updateUI("SAVED!", "#f44336");
        } else if (inNet) {
            score++; streak++;
            createExplosion(targetX, targetY);
            currentChallenges.forEach(c => { if (!c.completed && c.check(heightPos, streak, difficulty, powerVal)) c.completed = true; });
            renderChallenges(); checkUnlocks(); updateUI("GOAL!", "#ffeb3b");
        } else {
            lives--; streak = 0; updateUI(targetY > 120 ? "TOO LOW!" : "MISSED!", "#fff");
        }

        if (activeAbility) { startCooldown(activeAbility); activeAbility = null; }
        document.querySelectorAll('.ability-btn').forEach(b => b.classList.remove('active-ready'));
        setTimeout(() => { resetBall(); if (lives <= 0) showGameOver(); }, 1000);
    }, speed * 1000);
}

function handleInput() {
    if (isAnimating) return;
    if (gameState === 'AIMING') gameState = 'HEIGHT';
    else if (gameState === 'HEIGHT') gameState = 'POWER';
    else if (gameState === 'POWER') { gameState = 'SHOOTING'; executeShot(); }
}

function setDifficulty(l) {
    difficulty = l; lives = (l === 'Hard') ? 3 : (l === 'Medium' ? 5 : 7);
    score = 0; streak = 0;
    document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
    event.currentTarget.classList.add('active');
    updateUI("Mode: " + l, "white"); resetBall();
}

function checkUnlocks() {
    if (score >= 3 && !unlocked.curve) unlock('curve');
    if (score >= 7 && !unlocked.zigzag) unlock('zigzag');
    if (score >= 12 && !unlocked.power) unlock('power');
}

function unlock(t) {
    unlocked[t] = true;
    const b = document.getElementById('btn-' + t);
    b.classList.remove('locked');
    b.querySelector('.unlock-at').innerText = "READY";
}

function activateAbility(t) {
    if (!unlocked[t] || cooldowns[t] || isAnimating) return;
    activeAbility = t;
    document.querySelectorAll('.ability-btn').forEach(b => b.classList.remove('active-ready'));
    document.getElementById('btn-' + t).classList.add('active-ready');
}

function startCooldown(t) {
    cooldowns[t] = true;
    let overlay = document.getElementById('cd-' + t);
    let time = 30;
    let int = setInterval(() => {
        time -= 0.1; overlay.style.height = (time / 30 * 100) + "%";
        if (time <= 0) { clearInterval(int); cooldowns[t] = false; }
    }, 100);
}

function updateUI(m, c) {
    document.getElementById('message').innerText = m;
    document.getElementById('message').style.color = c;
    document.getElementById('score').innerText = score;
    document.getElementById('lives').innerText = lives;
}

function resetBall() {
    const b = document.getElementById('ball');
    b.style.transition = "none"; b.style.left = "185px"; b.style.top = "auto"; b.style.bottom = "20px"; b.style.transform = "scale(1)";
    gameState = 'AIMING'; powerVal = 0; document.getElementById('power-fill').style.width = "0%";
    isAnimating = false;
}

function showGameOver() {
    gameState = 'FINISHED'; document.getElementById('message').innerText = "GAME OVER!";
    document.getElementById('shoot-btn').style.display = "none";
    document.getElementById('resetBtn').style.display = "inline-block";
}

function resetGame() { location.reload(); }