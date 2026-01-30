import {
  Application,
  Assets,
  BlurFilter,
  Color,
  Container,
  FillGradient,
  Graphics,
  Sprite,
  Text,
  TextStyle,
  Texture,
} from 'pixi.js';

(async () => {
  const CONFIG = {
    COLS: 6,
    ROWS: 6,
    SYMBOL_SIZE: 100,
    DROP_SPEED: 800,
    BOUNCE_DURATION: 150,
    DEMO_MODE: false,
  };

  const app = new Application();
  await app.init({ background: '#1099bb', resizeTo: window });
  document.body.appendChild(app.canvas);

  await Assets.load([
    'https://pixijs.com/assets/eggHead.png',
    'https://pixijs.com/assets/flowerTop.png',
    'https://pixijs.com/assets/helmlok.png',
    'https://pixijs.com/assets/skully.png',
  ]);

  const SYMBOL_TYPES = {
    HIGH1: 0,
    HIGH2: 1,
    HIGH3: 2,
    HIGH4: 3,
  };

  const slotTextures = [
    Texture.from('https://pixijs.com/assets/eggHead.png'),
    Texture.from('https://pixijs.com/assets/flowerTop.png'),
    Texture.from('https://pixijs.com/assets/helmlok.png'),
    Texture.from('https://pixijs.com/assets/skully.png'),
  ];

  let grid = [];
  const gridContainer = new Container();
  app.stage.addChild(gridContainer);

  const gridWidth = CONFIG.COLS * CONFIG.SYMBOL_SIZE;
  const gridHeight = CONFIG.ROWS * CONFIG.SYMBOL_SIZE;
  const margin = (app.screen.height - gridHeight) / 2;
  gridContainer.x = (app.screen.width - gridWidth) / 2;
  gridContainer.y = margin;

  function getRandomSymbolType() {
    return Math.floor(Math.random() * slotTextures.length);
  }

  function createSymbolSprite(type) {
    const sprite = new Sprite(slotTextures[type]);
    sprite.width = CONFIG.SYMBOL_SIZE * 0.9;
    sprite.height = CONFIG.SYMBOL_SIZE * 0.9;
    sprite.anchor.set(0.5);
    return sprite;
  }

  function gridToPixel(row, col) {
    return {
      x: col * CONFIG.SYMBOL_SIZE + CONFIG.SYMBOL_SIZE / 2,
      y: row * CONFIG.SYMBOL_SIZE + CONFIG.SYMBOL_SIZE / 2,
    };
  }

  function initGrid() {
    grid = [];
    for (let row = 0; row < CONFIG.ROWS; row++) {
      grid[row] = [];
      for (let col = 0; col < CONFIG.COLS; col++) {
        grid[row][col] = null;
      }
    }
  }

  function fillGridInstant() {
    for (let row = 0; row < CONFIG.ROWS; row++) {
      for (let col = 0; col < CONFIG.COLS; col++) {
        const type = getRandomSymbolType();
        const sprite = createSymbolSprite(type);
        const pos = gridToPixel(row, col);
        sprite.x = pos.x;
        sprite.y = pos.y;
        gridContainer.addChild(sprite);
        
        grid[row][col] = {
          type: type,
          sprite: sprite,
          isWild: false,
          isSticky: false,
          multiplier: 1,
        };
      }
    }
  }

  async function dropNewSymbols() {
    const dropPromises = [];

    for (let col = 0; col < CONFIG.COLS; col++) {
      let emptyCount = 0;
      for (let row = CONFIG.ROWS - 1; row >= 0; row--) {
        if (grid[row][col] === null) {
          emptyCount++;
        }
      }

      for (let row = CONFIG.ROWS - 1; row >= 0; row--) {
        if (grid[row][col] !== null) {
          let emptyBelow = 0;
          for (let r = row + 1; r < CONFIG.ROWS; r++) {
            if (grid[r][col] === null) emptyBelow++;
          }
          
          if (emptyBelow > 0) {
            const symbol = grid[row][col];
            const newRow = row + emptyBelow;
            grid[newRow][col] = symbol;
            grid[row][col] = null;
            
            const targetY = gridToPixel(newRow, col).y;
            dropPromises.push(animateDrop(symbol.sprite, targetY, emptyBelow));
          }
        }
      }

      for (let i = 0; i < emptyCount; i++) {
        const row = i;
        const type = getRandomSymbolType();
        const sprite = createSymbolSprite(type);
        const pos = gridToPixel(row, col);
        
        sprite.x = pos.x;
        sprite.y = -CONFIG.SYMBOL_SIZE * (emptyCount - i);
        gridContainer.addChild(sprite);
        
        grid[row][col] = {
          type: type,
          sprite: sprite,
          isWild: false,
          isSticky: false,
          multiplier: 1,
        };
        
        dropPromises.push(animateDrop(sprite, pos.y, emptyCount - i + row));
      }
    }

    await Promise.all(dropPromises);
  }

  function animateDrop(sprite, targetY, distance) {
    return new Promise((resolve) => {
      const startY = sprite.y;
      const duration = CONFIG.DROP_SPEED * Math.sqrt(distance);
      const startTime = Date.now();
      
      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        const easeProgress = 1 - (1 - progress) * (1 - progress);
        sprite.y = startY + (targetY - startY) * easeProgress;
        
        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          animateBounce(sprite, resolve);
        }
      };
      
      requestAnimationFrame(animate);
    });
  }

  function animateBounce(sprite, callback) {
    const originalScaleX = sprite.scale.x;
    const originalScaleY = sprite.scale.y;
    const duration = CONFIG.BOUNCE_DURATION;
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      const squash = Math.sin(progress * Math.PI) * 0.15;
      sprite.scale.x = originalScaleX * (1 + squash);
      sprite.scale.y = originalScaleY * (1 - squash);
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        sprite.scale.x = originalScaleX;
        sprite.scale.y = originalScaleY;
        if (callback) callback();
      }
    };
    
    requestAnimationFrame(animate);
  }

  async function spinGrid() {
    for (let row = 0; row < CONFIG.ROWS; row++) {
      for (let col = 0; col < CONFIG.COLS; col++) {
        if (grid[row][col]) {
          gridContainer.removeChild(grid[row][col].sprite);
          grid[row][col].sprite.destroy();
          grid[row][col] = null;
        }
      }
    }
    
    await dropNewSymbols();
  }

  const reels = [];
  const reelContainer = new Container();
  let demoRunning = false;

  function initReelDemo() {
    reelContainer.x = (app.screen.width - CONFIG.COLS * CONFIG.SYMBOL_SIZE) / 2;
    reelContainer.y = margin;
    
    for (let i = 0; i < CONFIG.COLS; i++) {
      const rc = new Container();
      rc.x = i * CONFIG.SYMBOL_SIZE;
      reelContainer.addChild(rc);

      const reel = {
        container: rc,
        symbols: [],
        position: 0,
        previousPosition: 0,
        blur: new BlurFilter(),
      };

      reel.blur.blurX = 0;
      reel.blur.blurY = 0;
      rc.filters = [reel.blur];

      const BUFFER = 2;
      const SYMBOLS_PER_REEL = CONFIG.ROWS + BUFFER;

      for (let j = 0; j < SYMBOLS_PER_REEL; j++) {
        const symbol = new Sprite(slotTextures[getRandomSymbolType()]);
        symbol.y = j * CONFIG.SYMBOL_SIZE;
        symbol.scale.x = symbol.scale.y = Math.min(
          CONFIG.SYMBOL_SIZE / symbol.width,
          CONFIG.SYMBOL_SIZE / symbol.height,
        );
        symbol.x = Math.round((CONFIG.SYMBOL_SIZE - symbol.width) / 2);
        reel.symbols.push(symbol);
        rc.addChild(symbol);
      }
      reels.push(reel);
    }
    
    app.stage.addChild(reelContainer);

    app.ticker.add(() => {
      for (let i = 0; i < reels.length; i++) {
        const r = reels[i];
        r.blur.blurY = (r.position - r.previousPosition) * 8;
        r.previousPosition = r.position;

        for (let j = 0; j < r.symbols.length; j++) {
          const s = r.symbols[j];
          const prevy = s.y;
          s.y = ((r.position + j) % r.symbols.length) * CONFIG.SYMBOL_SIZE - CONFIG.SYMBOL_SIZE;
          
          if (s.y < 0 && prevy > CONFIG.SYMBOL_SIZE) {
            s.texture = slotTextures[getRandomSymbolType()];
            s.scale.x = s.scale.y = Math.min(
              CONFIG.SYMBOL_SIZE / s.texture.width,
              CONFIG.SYMBOL_SIZE / s.texture.height,
            );
            s.x = Math.round((CONFIG.SYMBOL_SIZE - s.width) / 2);
          }
        }
      }
    });
  }

  function spinReelDemo() {
    if (demoRunning) return;
    demoRunning = true;

    for (let i = 0; i < reels.length; i++) {
      const r = reels[i];
      const extra = Math.floor(Math.random() * 3);
      const target = r.position + 10 + i * 5 + extra;
      const time = 2500 + i * 600 + extra * 600;

      tweenTo(r, 'position', target, time, backout(0.5), null,
        i === reels.length - 1 ? () => { demoRunning = false; } : null);
    }
  }

  const tweening = [];

  function tweenTo(object, property, target, time, easing, onchange, oncomplete) {
    const tween = {
      object,
      property,
      propertyBeginValue: object[property],
      target,
      easing,
      time,
      change: onchange,
      complete: oncomplete,
      start: Date.now(),
    };
    tweening.push(tween);
    return tween;
  }

  app.ticker.add(() => {
    const now = Date.now();
    const remove = [];

    for (let i = 0; i < tweening.length; i++) {
      const t = tweening[i];
      const phase = Math.min(1, (now - t.start) / t.time);

      t.object[t.property] = lerp(t.propertyBeginValue, t.target, t.easing(phase));
      if (t.change) t.change(t);
      if (phase === 1) {
        t.object[t.property] = t.target;
        if (t.complete) t.complete(t);
        remove.push(t);
      }
    }
    for (let i = 0; i < remove.length; i++) {
      tweening.splice(tweening.indexOf(remove[i]), 1);
    }
  });

  function lerp(a1, a2, t) {
    return a1 * (1 - t) + a2 * t;
  }

  function backout(amount) {
    return (t) => --t * t * ((amount + 1) * t + amount) + 1;
  }

  const top = new Graphics().rect(0, 0, app.screen.width, margin).fill({ color: 0x0 });
  const bottom = new Graphics().rect(0, gridHeight + margin, app.screen.width, margin).fill({ color: 0x0 });

  const fill = new FillGradient(0, 0, 0, 2);
  [0xffffff, 0x00ff99].forEach((color, index) => {
    fill.addColorStop(index / 2, Color.shared.setValue(color).toNumber());
  });

  const style = new TextStyle({
    fontFamily: 'Arial',
    fontSize: 36,
    fontStyle: 'italic',
    fontWeight: 'bold',
    fill: { fill },
    stroke: { color: 0x4a1850, width: 5 },
    dropShadow: { color: 0x000000, angle: Math.PI / 6, blur: 4, distance: 6 },
  });

  const modeText = new Text(CONFIG.DEMO_MODE ? 'DEMO MODE (Reel Spin)' : 'GAME MODE (Grid Drop)', style);
  modeText.x = Math.round((top.width - modeText.width) / 2);
  modeText.y = Math.round((margin - modeText.height) / 2);
  top.addChild(modeText);

  const playText = new Text('SPIN', style);
  playText.x = Math.round((bottom.width - playText.width) / 2);
  playText.y = app.screen.height - margin + Math.round((margin - playText.height) / 2);
  bottom.addChild(playText);

  const toggleStyle = new TextStyle({ ...style, fontSize: 20 });
  const toggleText = new Text('[Press T to toggle mode]', toggleStyle);
  toggleText.x = 20;
  toggleText.y = app.screen.height - margin + Math.round((margin - toggleText.height) / 2);
  bottom.addChild(toggleText);

  app.stage.addChild(top);
  app.stage.addChild(bottom);

  let isSpinning = false;

  bottom.eventMode = 'static';
  bottom.cursor = 'pointer';
  bottom.addListener('pointerdown', async () => {
    if (isSpinning) return;
    
    if (CONFIG.DEMO_MODE) {
      spinReelDemo();
    } else {
      isSpinning = true;
      await spinGrid();
      isSpinning = false;
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 't' || e.key === 'T') {
      CONFIG.DEMO_MODE = !CONFIG.DEMO_MODE;
      modeText.text = CONFIG.DEMO_MODE ? 'DEMO MODE (Reel Spin)' : 'GAME MODE (Grid Drop)';
      modeText.x = Math.round((top.width - modeText.width) / 2);
      
      gridContainer.visible = !CONFIG.DEMO_MODE;
      reelContainer.visible = CONFIG.DEMO_MODE;
    }
  });

  initGrid();
  fillGridInstant();
  initReelDemo();
  
  gridContainer.visible = !CONFIG.DEMO_MODE;
  reelContainer.visible = CONFIG.DEMO_MODE;

})();
