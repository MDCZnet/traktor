// Herní proměnné
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Kontrola, zda canvas existuje a má kontext
if (!canvas || !ctx) {
    console.error('Canvas nebo context není dostupný');
    throw new Error('Canvas initialization failed');
}

// Zvukové efekty
const catSound = new Audio('cat.mp3');
catSound.volume = 0.7;

const grabSound = new Audio('grab.mp3');
grabSound.volume = 0.7;

const dinoSound = new Audio('dino.mp3');
dinoSound.volume = 0.7;

// Obrázky
const tractorImg = new Image();
tractorImg.src = 'tractor.png';

const tractorDinoImg = new Image();
tractorDinoImg.src = 'tractor-dino.png';

const catImg = new Image();
catImg.src = 'cat.png';

const catHiddenImg = new Image();
catHiddenImg.src = 'cat-hidden.png';

const grabImg = new Image();
grabImg.src = 'grab.png';

const dinoImg = new Image();
dinoImg.src = 'dino.png';

// Responzivní rozměry
let gameWidth = 800;
let gameHeight = 600;
let scaleX = 1;
let scaleY = 1;

// Herní stav
let speed = 1;
let gameRunning = true;

// Traktor (responzivní velikost)
const tractor = {
    x: 0, // Bude nastaven přesně na střed v resizeCanvas
    y: 0, // Bude nastaven v resizeCanvas
    baseWidth: 200,  // Základní šířka pro výpočet
    baseHeight: 200, // Základní výška pro výpočet
    width: 200,  // Aktuální šířka (bude přepočítána)
    height: 200, // Aktuální výška (bude přepočítána)
    speed: 5,
    wheelRotation: 0,
    wheelSpeed: 0.1,
    implementOffset: 0 // Offset pro animaci zemědělského nástroje
};

// Překážky a bonusy
let obstacles = [];
let bonuses = [];
let particles = [];
let pulledBales = []; // Balíky táhnuté za traktorem
let dinoObjects = []; // Dino objekty

// Stav transformace traktoru
let tractorTransformed = false;
let transformationEndTime = 0;

// Proměnné pro počasí
let weatherState = 'clear'; // 'clear', 'rain', 'rainbow', 'night'
let weatherEndTime = 0;
let lastWeatherCheck = 0;
let raindrops = [];

// Systém pro navyšování obtížnosti
let gameStartTime = 0;
let maxCatsAllowed = 1; // Začíná s 1 kočkou
let lastDifficultyIncrease = 0;

// Skóre systém
let highestScore = 0;
try {
    highestScore = parseInt(localStorage.getItem('tractorHighScore') || '0');
} catch (e) {
    console.warn('LocalStorage není dostupný:', e);
}

// Ovládání
let leftPressed = false;
let rightPressed = false;

// Herní mechaniky
let obstacleSpawnRate = 0.005; // Výrazně sníženo z 0.02 na 0.005 (4x méně)
let bonusSpawnRate = 0.003;    // Také sníženo pro vyváženost
let speedIncreaseRate = 0.0005;

// Funkce pro nastavení responzivní velikosti
function resizeCanvas() {
    // Zachování poměru stran 16:9
    const targetRatio = 16 / 9;
    const windowRatio = window.innerWidth / window.innerHeight;
    
    if (windowRatio > targetRatio) {
        // Okno je širší - omezíme šířku
        gameHeight = window.innerHeight;
        gameWidth = gameHeight * targetRatio;
    } else {
        // Okno je vyšší - omezíme výšku  
        gameWidth = window.innerWidth;
        gameHeight = gameWidth / targetRatio;
    }
    
    canvas.width = gameWidth;
    canvas.height = gameHeight;
    
    // Centování canvas pomocí CSS
    canvas.style.left = (window.innerWidth - gameWidth) / 2 + 'px';
    canvas.style.top = (window.innerHeight - gameHeight) / 2 + 'px';
    
    // Přepočítání škálovacích faktorů
    scaleX = gameWidth / 800;
    scaleY = gameHeight / 600;
    
    // Responzivní velikost traktoru (max 25% šířky obrazovky, min 80px)
    const tractorScale = Math.min(gameWidth * 0.25, gameHeight * 0.3);
    tractor.width = Math.max(tractorScale, 80);
    tractor.height = tractor.width; // Zachování čtvercového poměru
    
    // Zobrazení/skrytí mobilních ovládacích prvků
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
                     ('ontouchstart' in window) || 
                     (window.innerWidth <= 768);
    
    // Aktualizace pozice traktoru při změně velikosti
    if (tractor) {
        tractor.x = gameWidth / 2 - tractor.width / 2;
        // Menší odstup na mobilních zařízeních - traktor blíž ke spodku
        const bottomOffset = isMobile ? 40 : 80;
        tractor.y = gameHeight - tractor.height - bottomOffset;
    }
    
    const controls = document.getElementById('controls');
    if (controls) {
        controls.style.display = isMobile ? 'flex' : 'none';
    }
}

// Inicializace hry
function init() {
    // Nastavení responzivní velikosti
    resizeCanvas();
    
    // Event listener pro změnu velikosti okna
    window.addEventListener('resize', resizeCanvas);
    
    // Přednahrání zvuku
    catSound.preload = 'auto';
    catSound.load();
    
    // Přednahrání obrázku traktoru
    tractorImg.onload = function() {
        console.log('Obrázek traktoru načten úspěšně');
        
        // Automatické nastavení velikosti podle poměru obrázku (zmenšeno dalších 50%)
        const aspectRatio = tractorImg.naturalWidth / tractorImg.naturalHeight;
        const baseSize = 500; // Další zmenšení základní velikosti (50% z 1000px)
        
        if (aspectRatio > 1) {
            // Obrázek je širší než vysoký
            tractor.width = baseSize;
            tractor.height = baseSize / aspectRatio;
        } else {
            // Obrázek je vyšší než široký
            tractor.height = baseSize;
            tractor.width = baseSize * aspectRatio;
        }
        
        console.log(`Velikost traktoru: ${tractor.width}x${tractor.height}`);
        
        // Inicializace traktoru až po načtení obrázku
        resetGame();
        // Spuštění hry
        gameLoop();
    };
    
    tractorImg.onerror = function() {
        console.error('Chyba při načítání obrázku tractor.png');
        // Spustíme hru i bez obrázku (s fallback)
        resetGame();
        gameLoop();
    };
    
    // Pokud je obrázek už načten
    if (tractorImg.complete) {
        resetGame();
        gameLoop();
    }
    
    // Virtuální ovládání
    const leftBtn = document.getElementById('leftBtn');
    const rightBtn = document.getElementById('rightBtn');
    
    // Touch a mouse eventy pro virtuální tlačítka
    if (leftBtn) {
        leftBtn.addEventListener('mousedown', () => leftPressed = true);
        leftBtn.addEventListener('mouseup', () => leftPressed = false);
        leftBtn.addEventListener('mouseleave', () => leftPressed = false);
        leftBtn.addEventListener('touchstart', (e) => { e.preventDefault(); leftPressed = true; });
        leftBtn.addEventListener('touchend', (e) => { e.preventDefault(); leftPressed = false; });
    }
    
    if (rightBtn) {
        rightBtn.addEventListener('mousedown', () => rightPressed = true);
        rightBtn.addEventListener('mouseup', () => rightPressed = false);
        rightBtn.addEventListener('mouseleave', () => rightPressed = false);
        rightBtn.addEventListener('touchstart', (e) => { e.preventDefault(); rightPressed = true; });
        rightBtn.addEventListener('touchend', (e) => { e.preventDefault(); rightPressed = false; });
    }
    
    // Klávesnice pro desktop
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            leftPressed = true;
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            rightPressed = true;
        }
    });
    
    document.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            leftPressed = false;
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            rightPressed = false;
        }
    });
    
    drawStartScreen();
}

// Reset herních hodnot
function resetGame() {
    speed = 1;
    // Přepočítání velikosti traktoru při resetu
    const tractorScale = Math.min(gameWidth * 0.25, gameHeight * 0.3);
    tractor.width = Math.max(tractorScale, 80);
    tractor.height = tractor.width;
    
    // Pozicování traktoru na střed
    tractor.x = gameWidth / 2 - tractor.width / 2;
    // Detekce mobilního zobrazení pro správné pozicování
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || 
                     ('ontouchstart' in window) || 
                     (window.innerWidth <= 768);
    const bottomOffset = isMobile ? 40 : 80;
    tractor.y = gameHeight - tractor.height - bottomOffset;
    
    obstacles = [];
    bonuses = [];
    particles = [];
    pulledBales = []; // Reset táhnutých balíků
    obstacleSpawnRate = 0.005; // Výrazně sníženo
    bonusSpawnRate = 0.003;    // Také sníženo
    speedIncreaseRate = 0.0005;
    
    // Reset systému obtížnosti
    gameStartTime = Date.now();
    maxCatsAllowed = 1;
    lastDifficultyIncrease = 0;
}

// Hlavní herní smyčka
function gameLoop() {
    if (!gameRunning) return;
    
    update();
    draw();
    
    requestAnimationFrame(gameLoop);
}

// Update logiky
function update() {
    // Pohyb traktoru
    if (leftPressed && tractor.x > 0) {
        tractor.x -= tractor.speed * scaleX;
    }
    if (rightPressed && tractor.x < gameWidth - tractor.width) {
        tractor.x += tractor.speed * scaleX;
    }
    
    // Kontinuální rotace kol (traktor "jede" stále dopředu) - velmi zpomaleno
    tractor.wheelRotation += tractor.wheelSpeed * 0.05 * (1 + speed * 0.05);
    
    // Zvýšení rychlosti
    speed += speedIncreaseRate;
    
    // Navyšování obtížnosti každou minutu - více koček
    const difficultyTime = Date.now();
    const gameTimeMinutes = Math.floor((difficultyTime - gameStartTime) / 60000); // Počet celých minut
    
    if (gameTimeMinutes > lastDifficultyIncrease) {
        lastDifficultyIncrease = gameTimeMinutes;
        maxCatsAllowed = Math.min(1 + gameTimeMinutes, 5); // Maximum 5 koček současně
        console.log(`Minuta ${gameTimeMinutes}: Maximum koček zvýšeno na ${maxCatsAllowed}`);
    }
    
    // Spawn překážek - dynamicky rostoucí počet koček
    const currentCats = obstacles.filter(obs => obs.obstacleType === 'cat').length;
    if (Math.random() < obstacleSpawnRate && currentCats < maxCatsAllowed) {
        const horizonY = gameHeight * 0.15;
        
        // 20% šance na skrytou kočku
        const isHiddenCat = Math.random() < 0.2;
        
        // Skrytá kočka má velikost jako grab.png, normální kočka má původní velikost
        const initialWidth = isHiddenCat ? 10 * scaleX : 5 * scaleX;
        const initialHeight = isHiddenCat ? 12 * scaleY : 6 * scaleY;
        const finalWidth = isHiddenCat ? 150 * scaleX : 75 * scaleX;
        const finalHeight = isHiddenCat ? 180 * scaleY : 90 * scaleY;
        
        obstacles.push({
            x: Math.random() * gameWidth,
            y: horizonY,
            width: initialWidth,
            height: initialHeight,
            targetWidth: finalWidth,
            targetHeight: finalHeight,
            speed: (0.6 + speed * 0.2) * scaleY,
            type: 'obstacle',
            obstacleType: 'cat',
            catType: isHiddenCat ? 'hidden' : 'normal', // Nová vlastnost pro typ kočky
            distance: 1.0
        });
    }
    
    // Spawn balíků slamy - zvětšené o 100%, více často
    if (Math.random() < bonusSpawnRate * 3 && bonuses.length < 8) {
        const horizonY = gameHeight * 0.15;
        bonuses.push({
            x: Math.random() * gameWidth,
            y: horizonY,
            width: 10 * scaleX,  // 2x větší počáteční velikost
            height: 12 * scaleY,
            targetWidth: 150 * scaleX,   // 2x větší cílová velikost (100% zvětšení)
            targetHeight: 180 * scaleY,
            speed: (0.6 + speed * 0.2) * scaleY,
            type: 'bonus',
            rotation: 0,
            distance: 1.0
        });
    }
    
    // Spawn dino objektů - jednou za 30 sekund (méně často)
    const currentTime = Date.now();
    if (!window.lastDinoSpawn) window.lastDinoSpawn = 0;
    
    if (currentTime - window.lastDinoSpawn > 30000 && dinoObjects.length < 1) {
        window.lastDinoSpawn = currentTime;
        const horizonY = gameHeight * 0.15;
        dinoObjects.push({
            x: Math.random() * gameWidth,
            y: horizonY,
            width: 10 * scaleX,  // Počáteční velikost zvětšeno o 30%
            height: 13 * scaleY,
            targetWidth: 156 * scaleX,   // Cílová velikost zvětšeno o 30% (120 * 1.3)
            targetHeight: 182 * scaleY,  // Cílová velikost zvětšeno o 30% (140 * 1.3)
            speed: (0.5 + speed * 0.15) * scaleY,
            type: 'dino',
            distance: 1.0
        });
        console.log('Dino spawned! Total dino objects:', dinoObjects.length);
    }
    
    // Update překážek s perspektivou
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        
        // Aktualizace vzdálenosti (přibližování k traktoru) - zvýšeno o 100%
        obstacle.distance -= obstacle.speed * 0.001;
        
        // Přepočet pozice a velikosti podle perspektivy
        const progress = Math.max(0, 1 - obstacle.distance);
        obstacle.y = gameHeight * 0.15 + progress * (gameHeight * 0.85 - obstacle.targetHeight);
        obstacle.width = obstacle.targetWidth * (0.1 + progress * 0.9);
        obstacle.height = obstacle.targetHeight * (0.1 + progress * 0.9);
        
        // Odstranění překážek za traktorem
        if (obstacle.distance <= 0 || obstacle.y > gameHeight) {
            obstacles.splice(i, 1);
            continue;
        }
        
        // Kolize s traktorem
        if (checkCollision(tractor, obstacles[i])) {
            // Přehrání zvuku kočky při kolizi
            if (obstacles[i].obstacleType === 'cat') {
                catSound.currentTime = 0; // Restart zvuku
                catSound.play().catch(e => console.error('Chyba při přehrávání zvuku kočky:', e));
                
                if (tractorTransformed) {
                    // Ukončení dino režimu při kolizi s kočkou
                    tractorTransformed = false;
                    console.log('Dino režim ukončen kolizí s kočkou');
                } else {
                    // Normální ztráta balíků pokud NENÍ v dino režimu
                    pulledBales = [];
                }
            }
            
            createExplosion(obstacles[i].x + obstacles[i].width/2, obstacles[i].y + obstacles[i].height/2);
            obstacles.splice(i, 1);
            
            // Pouze vytvoření efektu, žádné ztracení životů
        }
    }
    
    // Update bonusů s perspektivou
    for (let i = bonuses.length - 1; i >= 0; i--) {
        const bonus = bonuses[i];
        
        // Aktualizace vzdálenosti - stejná rychlost jako kočky
        bonus.distance -= bonus.speed * 0.001;
        bonus.rotation += 0.1;
        
        // Přepočet pozice a velikosti podle perspektivy
        const progress = Math.max(0, 1 - bonus.distance);
        bonus.y = gameHeight * 0.15 + progress * (gameHeight * 0.85 - bonus.targetHeight);
        bonus.width = bonus.targetWidth * (0.1 + progress * 0.9);
        bonus.height = bonus.targetHeight * (0.1 + progress * 0.9);
        
        // Odstranění bonusů za traktorem
        if (bonus.distance <= 0 || bonus.y > gameHeight) {
            bonuses.splice(i, 1);
            continue;
        }
        
        // Kolize s traktorem - balík se připojí za řadu balíků
        if (checkCollision(tractor, bonuses[i])) {
            // Přehrání zvuku grab.mp3 při sebrání balíku
            grabSound.currentTime = 0;
            grabSound.play().catch(e => console.error('Chyba při přehrávání zvuku grab:', e));
            
            // Přidání balíku za traktor s menšími náhodnými offsety
            const newBale = {
                index: pulledBales.length,
                randomOffsetX: (Math.random() - 0.5) * 40, // Velmi malý horizontální offset
                randomOffsetY: (Math.random() - 0.5) * 30   // Velmi malý vertikální offset
            };
            pulledBales.push(newBale);
            // Balík přidán za traktor
            
            createSparkles(bonuses[i].x + bonuses[i].width/2, bonuses[i].y + bonuses[i].height/2);
            bonuses.splice(i, 1);
        }
    }
    
    // Update dino objektů s perspektivou
    for (let i = dinoObjects.length - 1; i >= 0; i--) {
        const dino = dinoObjects[i];
        
        // Aktualizace vzdálenosti - stejná rychlost jako balíky
        dino.distance -= dino.speed * 0.001;
        
        // Přepočet pozice a velikosti podle perspektivy
        const progress = Math.max(0, 1 - dino.distance);
        dino.y = gameHeight * 0.15 + progress * (gameHeight * 0.85 - dino.targetHeight);
        dino.width = dino.targetWidth * (0.1 + progress * 0.9);
        dino.height = dino.targetHeight * (0.1 + progress * 0.9);
        
        // Odstranění dino objektů za traktorem
        if (dino.distance <= 0 || dino.y > gameHeight) {
            dinoObjects.splice(i, 1);
            continue;
        }
        
        // Kolize s traktorem - transformace na 7 sekund
        if (checkCollision(tractor, dinoObjects[i])) {
            // Přehrání zvuku dino.mp3 při transformaci
            dinoSound.currentTime = 0;
            dinoSound.play().catch(e => console.error('Chyba při přehrávání zvuku dino:', e));
            
            // Aktivace transformace - bez časového omezení
            tractorTransformed = true;
            
            createSparkles(dinoObjects[i].x + dinoObjects[i].width/2, dinoObjects[i].y + dinoObjects[i].height/2);
            dinoObjects.splice(i, 1);
        }
    }
    
    // Transformace se ukončí pouze kolizí s kočkou (žádné časové omezení)
    
    // Počasí - kontrola každých 15 sekund s automatickým přepínáním
    const weatherTime = Date.now();
    if (weatherTime - lastWeatherCheck > 15000) { // 15 sekund
        lastWeatherCheck = weatherTime;
        
        // Vždy spustí počasí - náhodný výběr ze 4 typů (včetně clear)
        const weatherType = Math.random();
        if (weatherType < 0.25) {
            weatherState = 'rain';
            raindrops = [];
            console.log('Začíná pršet!');
            weatherEndTime = weatherTime + 20000; // 20 sekund
        } else if (weatherType < 0.5) {
            weatherState = 'rainbow';
            console.log('Objevila se duha!');
            weatherEndTime = weatherTime + 20000; // 20 sekund
        } else if (weatherType < 0.75) {
            weatherState = 'night';
            console.log('Nastává noc - zapínají se světla!');
            weatherEndTime = weatherTime + 20000; // 20 sekund
        } else {
            weatherState = 'clear';
            console.log('Jasné počasí');
            weatherEndTime = weatherTime + 20000; // 20 sekund
        }
    }
    
    // Kontrola konce počasí
    if (weatherState !== 'clear' && weatherTime >= weatherEndTime) {
        weatherState = 'clear';
        raindrops = [];
        console.log('Počasí skončilo');
    }
    
    // Update kapek deště
    if (weatherState === 'rain') {
        // Přidávání nových kapek
        if (Math.random() < 0.8) {
            for (let i = 0; i < 3; i++) {
                raindrops.push({
                    x: Math.random() * gameWidth,
                    y: -10,
                    speed: Math.random() * 5 + 8,
                    size: Math.random() * 2 + 1
                });
            }
        }
        
        // Update pozice kapek
        for (let i = raindrops.length - 1; i >= 0; i--) {
            const drop = raindrops[i];
            drop.y += drop.speed;
            
            if (drop.y > gameHeight) {
                raindrops.splice(i, 1);
            }
        }
    }
    
    // Update částic
    for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += 0.1; // Gravitace
        particle.life--;
        
        if (particle.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

// Kontrola kolizí
function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// Vytvoření exploze
function createExplosion(x, y) {
    for (let i = 0; i < 15; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8,
            life: 30,
            color: `hsl(${Math.random() * 60}, 100%, 50%)`,
            size: Math.random() * 4 + 2
        });
    }
}

// Vytvoření jisker pro bonusy
function createSparkles(x, y) {
    for (let i = 0; i < 10; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            life: 25,
            color: '#f39c12',
            size: Math.random() * 3 + 1
        });
    }
}

// Kreslení
function draw() {
    // Vyčištění canvas - průhledné pozadí (CSS se postará o vzhled)
    ctx.clearRect(0, 0, gameWidth, gameHeight);
    
    // Kreslení textury pole
    drawFieldTexture();
    
    // Kreslení 3D překážek (pod připojenými balíky)
    obstacles.forEach(obstacle => {
        drawObstacle3D(obstacle);
    });
    
    // Kreslení balíků pomocí grab.png (pod připojenými balíky)
    bonuses.forEach(bonus => {
        if (grabImg.complete && grabImg.naturalHeight !== 0) {
            ctx.drawImage(grabImg, bonus.x, bonus.y, bonus.width, bonus.height);
        } else {
            // Fallback - jednoduchý čtverec pokud se grab.png nenačetl
            ctx.fillStyle = '#8B4513';
            ctx.fillRect(bonus.x, bonus.y, bonus.width, bonus.height);
            
            // Jednoduchý text jako indikátor
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `${Math.max(bonus.width * 0.3, 8)}px Arial`;
            ctx.textAlign = 'center';
            ctx.fillText('📦', bonus.x + bonus.width/2, bonus.y + bonus.height/2);
        }
    });
    
    // Kreslení dino objektů pomocí dino.png (pod připojenými balíky)
    dinoObjects.forEach(dino => {
        if (dinoImg.complete && dinoImg.naturalHeight !== 0) {
            ctx.drawImage(dinoImg, dino.x, dino.y, dino.width, dino.height);
        } else {
            // Fallback - jednoduchý čtverec pokud se dino.png nenačetl
            ctx.fillStyle = '#228B22';
            ctx.fillRect(dino.x, dino.y, dino.width, dino.height);
            
            // Jednoduchý text jako indikátor
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `${Math.max(dino.width * 0.3, 8)}px Arial`;
            ctx.textAlign = 'center';
            ctx.fillText('🦕', dino.x + dino.width/2, dino.y + dino.height/2);
        }
    });
    
    // Kreslení světel před traktorem (pokud je noc)
    if (weatherState === 'night') {
        drawTractorLights();
    }
    
    // Kreslení traktoru
    drawTractor();
    
    // Kreslení táhnutých balíků za traktorem (nad přijíždějícími objekty)
    drawPulledBales();
    
    // Kreslení částic
    particles.forEach(particle => {
        ctx.fillStyle = particle.color;
        ctx.globalAlpha = particle.life / 30;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    });
    
    // Kreslení počasí
    drawWeather();
    
    // Zobrazení počtu balíků - VŽDY NA POPŘEDÍ (jako poslední)
    drawBaleCounter();
}

// Kreslení pozadí - nyní pouze jednoduché (CSS se postará o zbytek)
function drawRoad() {
    // Pozadí se kreslí pomocí CSS - tato funkce už není potřeba
    // Zachováno pro případnou budoucí funkcionalitu
}

// Kreslení čistého traktoru - bez animací
function drawTractor() {
    const x = tractor.x;
    const y = tractor.y;
    
    ctx.save();
    
    // Kreslení obrázku traktoru (normální nebo transformovaný)
    const currentTractorImg = tractorTransformed ? tractorDinoImg : tractorImg;
    
    if (currentTractorImg.complete && currentTractorImg.naturalHeight !== 0) {
        ctx.drawImage(currentTractorImg, x, y, tractor.width, tractor.height);
    } else {
        // Fallback - jednoduchý obdélník pokud se obrázek nenačetl
        ctx.fillStyle = tractorTransformed ? '#8B4513' : '#DC143C';
        ctx.fillRect(x, y, tractor.width, tractor.height);
        
        // Jednoduchý text jako indikátor (škálovaný podle velikosti traktoru)
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `${Math.max(tractor.width * 0.15, 12)}px Arial`;
        ctx.textAlign = 'center';
        const text = tractorTransformed ? 'DINO-TRAKTOR' : 'TRAKTOR';
        ctx.fillText(text, x + tractor.width/2, y + tractor.height/2);
    }
    
    ctx.restore();
}

// Kreslení jednoduché vlečky s balíky
function drawPulledBales() {
    if (pulledBales.length === 0) return;
    
    // Skrýt balíky během transformace (dino režim)
    if (tractorTransformed) return;
    
    // Responzivní velikost balíku podle velikosti obrazovky
    const baseBaleSize = 150;
    const mobileScale = Math.min(gameWidth / 800, gameHeight / 600); // Stejné škálování jako ostatní objekty
    const baleSize = baseBaleSize * mobileScale;
    
    // Kreslení balíků za traktorem náhodně přes sebe bez mezer
    pulledBales.forEach((bale, index) => {
        // První balík se částečně překrývá s traktorem (bez mezery)
        let baseX, baseY;
        
        if (index === 0) {
            // První balík úplně překrývá střed traktoru
            baseX = tractor.x + (tractor.width - baleSize) / 2;
            baseY = tractor.y + tractor.height / 2; // Překrývá celou zadní polovinu traktoru
        } else {
            // Ostatní balíky se vrství na hromadu - těsně u sebe bez mezer
            const layerHeight = Math.floor(index / 3); // Každé 3 balíky nová vrstva
            const layerIndex = index % 3;
            
            baseX = tractor.x + (tractor.width - baleSize) / 2 + (layerIndex - 1) * (baleSize * 0.3) + bale.randomOffsetX * 0.1;
            baseY = tractor.y + tractor.height / 2 - (layerHeight * baleSize * 0.6) + bale.randomOffsetY * 0.1; // Těsněji vrstvené
        }
        
        // Kreslení balíku pomocí grab.png ve zvětšené velikosti
        if (grabImg.complete && grabImg.naturalHeight !== 0) {
            ctx.drawImage(grabImg, baseX, baseY, baleSize, baleSize);
        } else {
            // Fallback s číslem balíku
            ctx.fillStyle = '#DAA520'; // Zlatá barva pro slámu
            ctx.fillRect(baseX, baseY, baleSize, baleSize);
            
            ctx.strokeStyle = '#B8860B';
            ctx.lineWidth = 2;
            ctx.strokeRect(baseX, baseY, baleSize, baleSize);
            
            ctx.fillStyle = '#8B4513';
            ctx.font = `${Math.max(baleSize * 0.15, 18)}px Arial`;
            ctx.textAlign = 'center';
            ctx.fillText(`${index + 1}`, baseX + baleSize/2, baseY + baleSize/2 + 6);
        }
    });
}

// Funkce pro kreslení realistických kol - zvětšených
function drawWheel(x, y, radius, isBig) {
    ctx.save();
    
    // Stín kola - větší
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(x + 6, y + 6, radius + 3, 0, Math.PI * 2);
    ctx.fill();
    
    // Pneumatika (černá) s realistickým vzorem
    ctx.fillStyle = '#1C1C1C';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Vzorek pneumatiky (chevron pattern jako na obrázku)
    ctx.strokeStyle = '#333';
    ctx.lineWidth = isBig ? 3 : 2;
    const patternCount = isBig ? 12 : 8;
    
    for(let i = 0; i < patternCount; i++) {
        const angle = (i / patternCount) * Math.PI * 2 + tractor.wheelRotation;
        
        // Chevron vzor (V-shape)
        const centerX = x + Math.cos(angle) * (radius * 0.7);
        const centerY = y + Math.sin(angle) * (radius * 0.7);
        
        const perpAngle = angle + Math.PI / 2;
        const chevronSize = isBig ? 8 : 5;
        
        ctx.beginPath();
        ctx.moveTo(centerX - Math.cos(perpAngle) * chevronSize, centerY - Math.sin(perpAngle) * chevronSize);
        ctx.lineTo(centerX, centerY);
        ctx.lineTo(centerX + Math.cos(perpAngle) * chevronSize, centerY + Math.sin(perpAngle) * chevronSize);
        ctx.stroke();
    }
    
    // Ráfek (šedý, realistický)
    const rimRadius = isBig ? radius - 12 : radius - 8;
    const rimGradient = ctx.createRadialGradient(x - 6, y - 6, 0, x, y, rimRadius);
    rimGradient.addColorStop(0, '#BDC3C7');
    rimGradient.addColorStop(0.7, '#95A5A6');
    rimGradient.addColorStop(1, '#7F8C8D');
    ctx.fillStyle = rimGradient;
    ctx.beginPath();
    ctx.arc(x, y, rimRadius, 0, Math.PI * 2);
    ctx.fill();
    
    // Střed kola - větší a detailnější
    const centerGradient = ctx.createRadialGradient(x - 3, y - 3, 0, x, y, rimRadius / 2.5);
    centerGradient.addColorStop(0, '#5D6D7E');
    centerGradient.addColorStop(1, '#34495E');
    ctx.fillStyle = centerGradient;
    ctx.beginPath();
    ctx.arc(x, y, rimRadius / 2.5, 0, Math.PI * 2);
    ctx.fill();
    
    // Paprsky kola - více detailní
    ctx.strokeStyle = '#2C3E50';
    ctx.lineWidth = isBig ? 4 : 3;
    const spokeCount = isBig ? 8 : 6;
    
    for(let i = 0; i < spokeCount; i++) {
        const angle = (i / spokeCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(angle) * (rimRadius / 3), y + Math.sin(angle) * (rimRadius / 3));
        ctx.lineTo(x + Math.cos(angle) * (rimRadius - 4), y + Math.sin(angle) * (rimRadius - 4));
        ctx.stroke();
    }
    
    // Náboj kola
    ctx.fillStyle = '#2C3E50';
    ctx.beginPath();
    ctx.arc(x, y, rimRadius / 5, 0, Math.PI * 2);
    ctx.fill();
    
    // Lesklý efekt na ráfku
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(x - rimRadius/3, y - rimRadius/3, rimRadius/4, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
}

// Kreslení zemědělského nástroje (kultivátoru) - zvětšený
function drawImplement(tractorX, tractorY) {
    const x = tractorX + tractor.width/2 - 60;  // Zvětšený offset
    const y = tractorY + tractor.height + 15;   // Větší vzdálenost
    
    tractor.implementOffset += 0.1;
    
    ctx.save();
    
    // Stín nástroje - větší
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x - 6, y + 66, 132, 24);
    
    // Hlavní rám kultivátoru (zelený) - zvětšený
    const frameGradient = ctx.createLinearGradient(x, y, x + 120, y);
    frameGradient.addColorStop(0, '#228B22');
    frameGradient.addColorStop(0.5, '#32CD32');
    frameGradient.addColorStop(1, '#006400');
    ctx.fillStyle = frameGradient;
    
    // Hlavní nosník - zvětšený
    ctx.fillRect(x, y, 120, 24);
    
    // Boční rámy - zvětšené
    ctx.fillRect(x - 9, y - 15, 18, 54);
    ctx.fillRect(x + 111, y - 15, 18, 54);
    
    // Spojovací rameno k traktoru - zvětšené
    ctx.fillStyle = '#2C3E50';
    ctx.fillRect(tractorX + tractor.width/2 - 6, tractorY + tractor.height - 15, 12, 36);
    
    // Triangulární spojení
    ctx.beginPath();
    ctx.moveTo(tractorX + tractor.width/2, tractorY + tractor.height + 21);
    ctx.lineTo(x + 30, y);
    ctx.lineTo(x + 90, y);
    ctx.closePath();
    ctx.fill();
    
    // Radlice/zuby kultivátoru - zvětšené
    ctx.fillStyle = '#C0C0C0';
    for(let i = 0; i < 15; i++) {  // Více zubů
        const toothX = x + 6 + i * 7;
        const bounce = Math.sin(tractor.implementOffset + i * 0.3) * 6;
        
        // Zub kultivátoru - větší
        ctx.fillRect(toothX, y + 24, 6, 36 + bounce);
        
        // Špička zubu - větší
        ctx.fillStyle = '#808080';
        ctx.fillRect(toothX, y + 54 + bounce, 6, 12);
        ctx.fillStyle = '#C0C0C0';
        
        // Prach při práci - více částic
        if (Math.random() < 0.4) {
            ctx.fillStyle = 'rgba(139, 69, 19, 0.4)';
            for(let j = 0; j < 5; j++) {
                ctx.beginPath();
                ctx.arc(toothX + 3 + (Math.random() - 0.5) * 24, 
                       y + 66 + bounce + j * 9, 
                       3 + Math.random() * 6, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#C0C0C0';
        }
    }
    
    // Hydraulické rameno - detailnější
    ctx.fillStyle = '#34495E';
    ctx.strokeStyle = '#2C3E50';
    ctx.lineWidth = 2;
    
    // Hydraulický válec
    ctx.fillRect(tractorX + tractor.width/2 - 30, tractorY + tractor.height - 30, 60, 12);
    ctx.strokeRect(tractorX + tractor.width/2 - 30, tractorY + tractor.height - 30, 60, 12);
    
    ctx.restore();
}

// Realistická textura pole s brázdami a trsy
function drawFieldTexture() {
    ctx.save();
    
    // Pouze v oblasti pole (pod oblohou)
    const fieldStartY = gameHeight * 0.15;
    
    // Velmi zpomalená animace
    const slowTime = Date.now() * 0.001;
    
    // Brázdy - nepravidelné čáry jako skutečné brázdy
    ctx.strokeStyle = 'rgba(139, 119, 47, 0.5)'; // Žluto-hnědá barva pro brázdy
    ctx.lineWidth = 3;
    
    const furrowCount = 8;
    for (let i = 0; i < furrowCount; i++) {
        const x = (gameWidth / furrowCount) * i + gameWidth / (furrowCount * 2);
        const offset = (slowTime * speed * 0.00001) % 30;
        
        ctx.beginPath();
        ctx.moveTo(x - 20, gameHeight);
        
        // Nepravidelná brázda s vlnkami
        for (let j = 0; j < 20; j++) {
            const y = gameHeight - (j * (gameHeight - fieldStartY) / 20);
            const wave = Math.sin(j * 0.5 + slowTime * 0.00001) * 3;
            const perspective = j / 20;
            const xPos = x + wave + (x - gameWidth/2) * perspective * -0.8;
            
            if (j === 0) {
                ctx.moveTo(xPos, y + offset);
            } else {
                ctx.lineTo(xPos, y + offset);
            }
        }
        ctx.stroke();
    }
    
    // Zbytky obilí a stébla - žluto-zlaté
    ctx.strokeStyle = 'rgba(218, 165, 32, 0.6)'; // Žluto-zlatá barva
    ctx.lineWidth = 2;
    
    for (let i = 0; i < 100; i++) {
        const x = Math.random() * gameWidth;
        const baseY = fieldStartY + Math.random() * (gameHeight - fieldStartY);
        const height = Math.random() * 8 + 4;
        
        // Velmi pomalý pohyb trsů
        const movingY = baseY + (slowTime * speed * 0.00005) % (gameHeight - fieldStartY);
        
        if (movingY < gameHeight && movingY > fieldStartY) {
            ctx.beginPath();
            ctx.moveTo(x, movingY);
            ctx.lineTo(x + Math.random() * 2 - 1, movingY - height);
            ctx.stroke();
        }
    }
    
    // Hrudky zeminy - tmavší hnědé
    ctx.fillStyle = 'rgba(160, 82, 45, 0.5)'; // Tmavší hnědé hrudky
    for (let i = 0; i < 60; i++) {
        const x = Math.random() * gameWidth;
        const baseY = fieldStartY + Math.random() * (gameHeight - fieldStartY);
        const size = Math.random() * 4 + 2;
        
        // Pohyb hrudek - výrazně zpomaleno
        const movingY = baseY + (slowTime * speed * 0.00001) % (gameHeight - fieldStartY);
        
        if (movingY < gameHeight && movingY > fieldStartY) {
            ctx.beginPath();
            ctx.ellipse(x, movingY, size, size * 0.6, Math.random() * Math.PI, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Stébla a detaily
    ctx.strokeStyle = 'rgba(107, 142, 35, 0.4)';
    ctx.lineWidth = 1;
    
    for (let i = 0; i < 50; i++) {
        const x = Math.random() * gameWidth;
        const baseY = fieldStartY + Math.random() * (gameHeight - fieldStartY);
        
        // Velmi pomalé stébla
        const movingY = baseY + (slowTime * speed * 0.00001) % (gameHeight - fieldStartY);
        
        if (movingY < gameHeight && movingY > fieldStartY) {
            ctx.beginPath();
            ctx.moveTo(x, movingY);
            ctx.lineTo(x + Math.random() * 4 - 2, movingY - Math.random() * 6 - 3);
            ctx.stroke();
        }
    }
    
    // Přidání malých kamínků pro bohatší texturu
    ctx.fillStyle = 'rgba(205, 133, 63, 0.6)';
    for (let i = 0; i < 100; i++) {
        const x = Math.random() * gameWidth;
        const baseY = fieldStartY + Math.random() * (gameHeight - fieldStartY);
        const size = Math.random() * 2 + 0.5;
        
        const movingY = baseY + (slowTime * speed * 0.00001) % (gameHeight - fieldStartY);
        
        if (movingY < gameHeight && movingY > fieldStartY) {
            ctx.beginPath();
            ctx.arc(x, movingY, size, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    // Sekundární jemné brázdy pro detailnější texturu
    ctx.strokeStyle = 'rgba(139, 119, 47, 0.25)';
    ctx.lineWidth = 1;
    
    const fineFurrowCount = 20;
    for (let i = 0; i < fineFurrowCount; i++) {
        const x = (gameWidth / fineFurrowCount) * i + Math.random() * 15;
        const offset = (slowTime * speed * 0.00001) % 20;
        
        ctx.beginPath();
        for (let j = 0; j < 12; j++) {
            const y = gameHeight - (j * (gameHeight - fieldStartY) / 12);
            const perspective = j / 12;
            const xPos = x + (x - gameWidth/2) * perspective * -0.3;
            
            if (j === 0) {
                ctx.moveTo(xPos, y + offset);
            } else {
                ctx.lineTo(xPos, y + offset);
            }
        }
        ctx.stroke();
    }
    
    ctx.restore();
}

// Kreslení kočičích překážek
function drawObstacle3D(obstacle) {
    const x = obstacle.x;
    const y = obstacle.y;
    const w = obstacle.width;
    const h = obstacle.height;
    
    // Všechny překážky jsou nyní kočky
    ctx.save();
    
    // Kočka na poli - výběr správného obrázku podle typu
    const isHiddenCat = obstacle.catType === 'hidden';
    const currentCatImg = isHiddenCat ? catHiddenImg : catImg;
    
    // Kreslení kočky pomocí příslušného obrázku
    if (currentCatImg.complete && currentCatImg.naturalHeight !== 0) {
        ctx.drawImage(currentCatImg, x, y, w, h);
    } else {
        // Fallback - různé barvy pro rozlišení typů pokud se obrázky nenačtou
        ctx.fillStyle = isHiddenCat ? '#800080' : '#FFA500'; // Fialová pro skrytou, oranžová pro normální
        ctx.fillRect(x, y, w, h);
        
        // Jednoduchý text jako indikátor
        ctx.fillStyle = '#000000';
        ctx.font = `${Math.max(w * 0.3, 8)}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText(isHiddenCat ? '🕵️' : '🐱', x + w/2, y + h/2);
    }
    
    ctx.restore();
}



// Kreslení světel traktoru
function drawTractorLights() {
    ctx.save();
    
    const tractorCenterX = tractor.x + tractor.width / 2;
    const tractorFrontY = tractor.y; // Přední část traktoru
    
    // Levé světlo - výraznější
    const leftLightGradient = ctx.createRadialGradient(
        tractorCenterX - 25, tractorFrontY + 20, 5,
        tractorCenterX - 25, tractorFrontY + 20, 300
    );
    leftLightGradient.addColorStop(0, 'rgba(255, 255, 200, 0.7)');
    leftLightGradient.addColorStop(0.2, 'rgba(255, 255, 150, 0.5)');
    leftLightGradient.addColorStop(0.5, 'rgba(255, 255, 100, 0.3)');
    leftLightGradient.addColorStop(1, 'rgba(255, 255, 100, 0.1)');
    
    ctx.fillStyle = leftLightGradient;
    ctx.beginPath();
    ctx.moveTo(tractorCenterX - 25, tractorFrontY + 20);
    ctx.lineTo(tractorCenterX - 200, tractorFrontY - 200);
    ctx.lineTo(tractorCenterX + 50, tractorFrontY - 200);
    ctx.closePath();
    ctx.fill();
    
    // Pravé světlo - výraznější
    const rightLightGradient = ctx.createRadialGradient(
        tractorCenterX + 25, tractorFrontY + 20, 5,
        tractorCenterX + 25, tractorFrontY + 20, 300
    );
    rightLightGradient.addColorStop(0, 'rgba(255, 255, 200, 0.7)');
    rightLightGradient.addColorStop(0.2, 'rgba(255, 255, 150, 0.5)');
    rightLightGradient.addColorStop(0.5, 'rgba(255, 255, 100, 0.3)');
    rightLightGradient.addColorStop(1, 'rgba(255, 255, 100, 0.1)');
    
    ctx.fillStyle = rightLightGradient;
    ctx.beginPath();
    ctx.moveTo(tractorCenterX + 25, tractorFrontY + 20);
    ctx.lineTo(tractorCenterX - 50, tractorFrontY - 200);
    ctx.lineTo(tractorCenterX + 200, tractorFrontY - 200);
    ctx.closePath();
    ctx.fill();
    
    ctx.restore();
}

// Kreslení počasí
function drawWeather() {
    if (weatherState === 'rain') {
        // Kreslení deště
        ctx.save();
        ctx.strokeStyle = 'rgba(173, 216, 230, 0.8)'; // Světle modrá
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        
        raindrops.forEach(drop => {
            ctx.beginPath();
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x - 2, drop.y - drop.size * 3);
            ctx.stroke();
        });
        
        // Efekt mlhy při dešti
        ctx.fillStyle = 'rgba(200, 200, 200, 0.1)';
        ctx.fillRect(0, 0, gameWidth, gameHeight);
        
        ctx.restore();
    } else if (weatherState === 'rainbow') {
        // Kreslení duhy
        ctx.save();
        
        const centerX = gameWidth / 2;
        const centerY = gameHeight * 0.2; // Střed nahoře pro správný oblouk nahoru
        const radius = gameWidth * 0.4;
        
        // Barvy duhy
        const colors = [
            'rgba(255, 0, 0, 0.7)',     // Červená
            'rgba(255, 165, 0, 0.7)',   // Oranžová
            'rgba(255, 255, 0, 0.7)',   // Žlutá
            'rgba(0, 255, 0, 0.7)',     // Zelená
            'rgba(0, 0, 255, 0.7)',     // Modrá
            'rgba(75, 0, 130, 0.7)',    // Indigová
            'rgba(238, 130, 238, 0.7)'  // Fialová
        ];
        
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        
        // Kreslení jednotlivých pásů duhy - správný oblouk nahoru
        colors.forEach((color, index) => {
            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius - (index * 10), Math.PI, 2 * Math.PI);
            ctx.stroke();
        });
        
        // Jemný glow efekt
        ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
        ctx.shadowBlur = 15;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius + 5, Math.PI, 2 * Math.PI);
        ctx.stroke();
        
        ctx.restore();
    } else if (weatherState === 'night') {
        // Noční režim - černé pozadí a světla traktoru
        ctx.save();
        
        // Tmavé pozadí přes celou obrazovku - o trochu tmavší
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillRect(0, 0, gameWidth, gameHeight);
        
        // Světla se kreslí v draw() funkci před traktorem
        
        ctx.restore();
    }
}

// Responzivní zobrazení počtu balíků a nejvyššího skóre v horní části obrazovky
function drawBaleCounter() {
    ctx.save();
    
    // Responzivní velikost písma podle velikosti obrazovky
    const fontSize = Math.min(gameWidth * 0.04, gameHeight * 0.06);
    ctx.font = `bold ${fontSize}px Arial`;
    
    // Text s počtem balíků
    const baleCount = pulledBales.length;
    
    // Aktualizace nejvyššího skóre
    if (baleCount > highestScore) {
        highestScore = baleCount;
        try {
            localStorage.setItem('tractorHighScore', highestScore.toString());
        } catch (e) {
            console.warn('Nelze uložit skóre do localStorage:', e);
        }
    }
    
    const currentText = `Balíky: ${baleCount}`;
    const highScoreText = `Nejvyšší: ${highestScore}`;
    
    // Měření šířky textů - pro nejvyšší skóre s menším písmem
    const currentTextWidth = ctx.measureText(currentText).width;
    
    // Změna velikosti písma pro nejvyšší skóre na polovinu
    const smallFontSize = fontSize / 2;
    ctx.font = `bold ${smallFontSize}px Arial`;
    const highScoreTextWidth = ctx.measureText(highScoreText).width;
    const maxWidth = Math.max(currentTextWidth, highScoreTextWidth);
    
    // Pozice - vlevo nahoře s paddingem
    const padding = Math.min(gameWidth * 0.03, gameHeight * 0.04);
    const x = padding;
    const y1 = padding + fontSize; // První řádek
    const y2 = y1 + smallFontSize + padding/2; // Druhý řádek s menším písmem
    
    // Pozadí pro lepší čitelnost - upravené pro menší druhý řádek
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(x - padding/2, y1 - fontSize, maxWidth + padding, fontSize + smallFontSize + padding);
    
    // První řádek - aktuální počet balíků (původní velikost písma)
    ctx.font = `bold ${fontSize}px Arial`;
    ctx.fillStyle = '#FFD700'; // Zlatá barva
    ctx.strokeStyle = '#8B4513'; // Hnědý okraj
    ctx.lineWidth = 2;
    ctx.strokeText(currentText, x, y1);
    ctx.fillText(currentText, x, y1);
    
    // Druhý řádek - nejvyšší skóre (poloviční velikost písma, pouze bílá barva)
    ctx.font = `bold ${smallFontSize}px Arial`;
    ctx.fillStyle = '#FFFFFF'; // Pouze bílá barva
    ctx.strokeStyle = 'none'; // Bez okraje
    ctx.fillText(highScoreText, x, y2);
    
    ctx.restore();
}

// Spuštění hry po načtení stránky
window.addEventListener('load', init);