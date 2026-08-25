const displayMode = typeof window.displayMode !== 'undefined' ? window.displayMode : 2; // 0=Music, 1=Movie, 2=Mixed, 3=Books, 4=All Mixed
const animationType = typeof window.animationType !== 'undefined' ? window.animationType : 0; // 0=Flip, 1=Flow
const bookLanguage = typeof window.bookLanguage !== 'undefined' ? window.bookLanguage : 0; // 0=Chinese, 1=All

const musicGenres = window.selectedMusicGenres && window.selectedMusicGenres.length > 0 ? window.selectedMusicGenres : ['pop', 'rock', 'jazz'];
const movieGenres = window.selectedMovieGenres && window.selectedMovieGenres.length > 0 ? window.selectedMovieGenres : ['action', 'comedy', 'drama'];

let musicArtworks = [
    'https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/4a/0c/3e/4a0c3e60-fef0-be2a-5a50-6a1005a76e73/196626943960.jpg/600x600bb.jpg',
    'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/a6/6e/bf/a66ebf79-5008-8948-b352-a790fc87446b/19UM1IM04638.rgb.jpg/600x600bb.jpg',
    'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/ec/f5/45/ecf545c0-24bd-90de-7639-3069e648c51d/075679804938.jpg/600x600bb.jpg',
    'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/e1/15/42/e1154273-8ecd-5702-e6e6-597f28001681/25UMGIM82363.rgb.jpg/600x600bb.jpg',
    'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/27/94/d4/2794d4fc-c3e2-2373-3e6c-dd82fd5aefe6/18UMGIM18200.rgb.jpg/600x600bb.jpg',
    'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/a6/63/54/a6635418-7d49-b237-d1c9-ba85fa57dbc6/075679886613.jpg/600x600bb.jpg'
];
let movieArtworks = ['https://static.tvmaze.com/uploads/images/original_untouched/425/1064746.jpg', 'https://static.tvmaze.com/uploads/images/original_untouched/425/1064747.jpg'];
let bookArtworks = ['https://covers.openlibrary.org/b/id/8259441-L.jpg', 'https://covers.openlibrary.org/b/id/8259442-L.jpg'];
const activeArtworks = new Set();
let tiles = [];
let cols = 0;
let rows = 0;

async function fetchWithTimeout(resource, options = {}) {
    const { timeout = 5000 } = options;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    const response = await fetch(resource, {
        ...options,
        signal: controller.signal  
    });
    clearTimeout(id);
    return response;
}

async function fetchArtworks() {
    const now = Date.now();
    const cacheTime = localStorage.getItem('artworksCacheTimeV4');
    
    // Use cache if it's less than 24 hours old
    if (cacheTime && (now - parseInt(cacheTime)) < 24 * 60 * 60 * 1000) {
        try {
            const cachedMusic = JSON.parse(localStorage.getItem('cachedMusicArtworksV4'));
            const cachedMovie = JSON.parse(localStorage.getItem('cachedMovieArtworksV4'));
            const cachedBook = JSON.parse(localStorage.getItem('cachedBookArtworksV4'));
            
            // Check if we have what we need based on displayMode
            let cacheValid = true;
            if ((displayMode === 0 || displayMode === 2 || displayMode === 4) && (!cachedMusic || cachedMusic.length <= 6)) cacheValid = false;
            if ((displayMode === 1 || displayMode === 2 || displayMode === 4) && (!cachedMovie || cachedMovie.length <= 2)) cacheValid = false;
            if ((displayMode === 3 || displayMode === 4) && (!cachedBook || cachedBook.length <= 2)) cacheValid = false;
            
            if (cacheValid) {
                musicArtworks = cachedMusic;
                movieArtworks = cachedMovie;
                bookArtworks = cachedBook;
                console.log("Loaded artworks from cache.");
                return;
            }
        } catch(e) {}
    }

    const promises = [];

    // Fetch Music
    if (displayMode === 0 || displayMode === 2 || displayMode === 4) {
        const selectedMusic = [...musicGenres].sort(() => 0.5 - Math.random()).slice(0, 3);
        const seenAlbums = new Set();
        for (const g of selectedMusic) {
            const url = `https://itunes.apple.com/search?term=${encodeURIComponent(g)}&entity=album&limit=100`;
            let success = false;
            try {
                const res = await fetchWithTimeout(url, { timeout: 3500 });
                if (!res.ok) throw new Error('Direct fetch failed');
                const data = await res.json();
                if (data.results) {
                    data.results.forEach(item => {
                        const albumName = item.collectionName ? item.collectionName.toLowerCase() : '';
                        if (item.artworkUrl100 && (!albumName || !seenAlbums.has(albumName))) {
                            if (albumName) seenAlbums.add(albumName);
                            musicArtworks.push(item.artworkUrl100.replace('100x100bb', '600x600bb'));
                        }
                    });
                    success = true;
                }
            } catch(e) {
                console.warn(`Direct fetch failed for ${g}, trying proxy...`);
            }
            
            if (!success) {
                try {
                    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
                    const res = await fetchWithTimeout(proxyUrl, { timeout: 4500 });
                    const data = await res.json();
                    if (data.results) {
                        data.results.forEach(item => {
                            const albumName = item.collectionName ? item.collectionName.toLowerCase() : '';
                            if (item.artworkUrl100 && (!albumName || !seenAlbums.has(albumName))) {
                                if (albumName) seenAlbums.add(albumName);
                                musicArtworks.push(item.artworkUrl100.replace('100x100bb', '600x600bb'));
                            }
                        });
                    }
                } catch(proxyErr) {
                    console.error(`Proxy fetch failed for ${g}`);
                }
            }
        }
        musicArtworks = musicArtworks.sort(() => Math.random() - 0.5);
    }

    // Fetch Movie
    if (displayMode === 1 || displayMode === 2 || displayMode === 4) {
        const pages = [];
        while(pages.length < 3) {
            const p = Math.floor(Math.random() * 20);
            if(!pages.includes(p)) pages.push(p);
        }
        
        const moviePromises = pages.map(page => 
            fetchWithTimeout(`https://api.tvmaze.com/shows?page=${page}`, { timeout: 4500 })
                .then(res => res.json())
                .catch(() => [])
        );
        const results = await Promise.all(moviePromises);
        results.forEach(data => {
            if (data && Array.isArray(data)) {
                data.forEach(show => {
                    const matchesGenre = movieGenres.some(g => {
                        if (g.toLowerCase() === 'chinese') {
                            return (show.network && show.network.country && show.network.country.code === 'CN') ||
                                   (show.webChannel && show.webChannel.country && show.webChannel.country.code === 'CN') ||
                                   (show.language && show.language.toLowerCase() === 'chinese');
                        }
                        return show.genres && show.genres.some(sg => sg.toLowerCase() === g.toLowerCase());
                    });
                    if (matchesGenre && show.image) {
                        movieArtworks.push(show.image.original || show.image.medium);
                    }
                });
            }
        });
        movieArtworks = movieArtworks.sort(() => Math.random() - 0.5);
    }

    // Fetch Books
    if (displayMode === 3 || displayMode === 4) {
        await fetchBookArtworks();
    }

    // Deduplicate and fallback
    musicArtworks = [...new Set(musicArtworks)];
    movieArtworks = [...new Set(movieArtworks)];
    bookArtworks = [...new Set(bookArtworks)];

    if (musicArtworks.length === 0) {
        musicArtworks = [
            'https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/4a/0c/3e/4a0c3e60-fef0-be2a-5a50-6a1005a76e73/196626943960.jpg/600x600bb.jpg',
            'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/a6/6e/bf/a66ebf79-5008-8948-b352-a790fc87446b/19UM1IM04638.rgb.jpg/600x600bb.jpg',
            'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/ec/f5/45/ecf545c0-24bd-90de-7639-3069e648c51d/075679804938.jpg/600x600bb.jpg',
            'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/e1/15/42/e1154273-8ecd-5702-e6e6-597f28001681/25UMGIM82363.rgb.jpg/600x600bb.jpg',
            'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/27/94/d4/2794d4fc-c3e2-2373-3e6c-dd82fd5aefe6/18UMGIM18200.rgb.jpg/600x600bb.jpg',
            'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/a6/63/54/a6635418-7d49-b237-d1c9-ba85fa57dbc6/075679886613.jpg/600x600bb.jpg'
        ];
    }
    if (movieArtworks.length === 0) movieArtworks = ['https://static.tvmaze.com/uploads/images/original_untouched/425/1064746.jpg', 'https://static.tvmaze.com/uploads/images/original_untouched/425/1064747.jpg'];
    if (bookArtworks.length === 0) bookArtworks = ['https://covers.openlibrary.org/b/id/8259441-L.jpg', 'https://covers.openlibrary.org/b/id/8259442-L.jpg'];

    // Save to cache
    try {
        localStorage.setItem('cachedMusicArtworksV4', JSON.stringify(musicArtworks));
        localStorage.setItem('cachedMovieArtworksV4', JSON.stringify(movieArtworks));
        localStorage.setItem('cachedBookArtworksV4', JSON.stringify(bookArtworks));
        localStorage.setItem('artworksCacheTimeV4', now.toString());
    } catch(e) {}
}

async function fetchBookArtworks() {
    try {
        const bookLanguage = typeof window.bookLanguage !== 'undefined' ? window.bookLanguage : 1; // 0=Chinese, 1=Mixed
        
        if (bookLanguage === 0) {
            // To ensure 100% high-quality Chinese book covers without API limitations or spam, 
            // we use 971 curated Douban covers hosted locally.
            for (let i = 0; i < 971; i++) {
                bookArtworks.push(`covers/${i}.jpg`);
            }
        } else {
            // Mixed/Western books using OpenLibrary
            const pages = [];
            for(let i=0; i<2; i++) {
                pages.push(Math.floor(Math.random() * 20) + 1);
            }
            
            const bookPromises = pages.map(page => 
                fetchWithTimeout(`https://openlibrary.org/search.json?q=subject:fiction&limit=100&page=${page}`, { timeout: 4500 })
                    .then(res => res.json())
                    .catch(() => ({}))
            );
            
            const results = await Promise.all(bookPromises);
            results.forEach(data => {
                if (data && data.docs) {
                    data.docs.forEach(doc => {
                        if (doc.cover_i) {
                            bookArtworks.push(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`);
                        }
                    });
                }
            });
        }
        
        // Fallback if no books loaded
        if (bookArtworks.length === 0) {
            bookArtworks = ['https://covers.openlibrary.org/b/id/8259441-L.jpg'];
        } else {
            bookArtworks = bookArtworks.sort(() => Math.random() - 0.5);
            // Limit the total cached books to avoid exceeding localStorage quota
            bookArtworks = bookArtworks.slice(0, 300);
            try {
                localStorage.setItem('cachedBookArtworksV4', JSON.stringify(bookArtworks));
            } catch(e) {}
        }
    } catch (err) {
        console.error("Error fetching books", err);
    }
}

function getRandomArtwork(type, previousUrl) {
    let pool = [];
    if (type === 'music') pool = musicArtworks;
    else if (type === 'movie') pool = movieArtworks;
    else if (type === 'book') pool = bookArtworks;
    else pool = [...musicArtworks, ...movieArtworks, ...bookArtworks];

    if (pool.length === 0) return '';
    
    let attempts = 0;
    let candidate = '';
    while (attempts < 200) {
        candidate = pool[Math.floor(Math.random() * pool.length)];
        if (!activeArtworks.has(candidate)) {
            break;
        }
        attempts++;
    }

    if (previousUrl) {
        activeArtworks.delete(previousUrl);
    }
    activeArtworks.add(candidate);
    return candidate;
}

function getGridTypes() {
    if (displayMode === 0) return ['music'];
    if (displayMode === 1) return ['movie'];
    if (displayMode === 2) return ['music', 'movie'];
    if (displayMode === 3) return ['book'];
    return ['music', 'movie', 'book']; // 4
}

function initFlipGrid() {
    const container = document.getElementById('mosaic-container');
    container.innerHTML = '';
    container.className = 'mosaic-container flip-mode';
    tiles = [];

    const width = window.innerWidth;
    const height = window.innerHeight;
    rows = Math.max(2, Math.round(height / 200));
    
    let colTypes = [];
    const types = getGridTypes();
    
    // Average ratio
    let totalRatio = 0;
    types.forEach(t => { totalRatio += (t === 'music' ? 1 : 0.667); });
    const avgColWidth = (height / rows) * (totalRatio / types.length);
    
    cols = Math.max(1, Math.round(width / avgColWidth));
    for (let i = 0; i < cols; i++) {
        colTypes.push(types[i % types.length]);
    }

    for (let c = 0; c < cols; c++) {
        const type = colTypes[c];
        const columnEl = document.createElement('div');
        columnEl.className = `mosaic-column ${type}`;
        container.appendChild(columnEl);

        for (let r = 0; r < rows; r++) {
            const tile = document.createElement('div');
            tile.className = 'tile';
            
            const inner = document.createElement('div');
            inner.className = 'tile-inner';
            
            const front = document.createElement('div');
            front.className = 'face front';
            const imgFront = document.createElement('img');
            const frontSrc = getRandomArtwork(type);
            imgFront.src = frontSrc;
            imgFront.setAttribute('data-original-src', frontSrc);
            imgFront.onload = () => imgFront.classList.add('loaded');
            front.appendChild(imgFront);
            
            const back = document.createElement('div');
            back.className = 'face back';
            const imgBack = document.createElement('img');
            const backSrc = getRandomArtwork(type);
            imgBack.src = backSrc;
            imgBack.setAttribute('data-original-src', backSrc);
            imgBack.onload = () => imgBack.classList.add('loaded');
            back.appendChild(imgBack);
            
            inner.appendChild(front);
            inner.appendChild(back);
            tile.appendChild(inner);
            columnEl.appendChild(tile);
            
            tiles.push({ el: tile, imgFront: imgFront, imgBack: imgBack, isFlipped: false, type: type });
        }
    }
}

function initFlowGrid() {
    const container = document.getElementById('mosaic-container');
    container.innerHTML = '';
    container.className = 'mosaic-container flow-mode';
    
    const width = window.innerWidth;
    const height = window.innerHeight;
    rows = Math.max(2, Math.round(height / 200));
    const rowHeight = height / rows;
    
    const types = getGridTypes();
    
    for (let r = 0; r < rows; r++) {
        const type = types[r % types.length];
        const rowEl = document.createElement('div');
        rowEl.className = `flow-row ${type}`;
        rowEl.style.height = `${rowHeight}px`;
        rowEl.style.position = 'relative';
        
        const speedLevel = window.flipSpeed || 3;
        // pixels per second = width / duration
        const duration = 60 - (speedLevel * 10) + Math.random() * 10;
        const itemWidth = type === 'music' ? rowHeight : rowHeight * 0.667;
        
        const itemsNeeded = Math.ceil(width / itemWidth) + 2;
        
        // Initial fill
        for (let i = 0; i < itemsNeeded; i++) {
            spawnFlowTile(rowEl, type, itemWidth, width, duration, i * itemWidth - itemWidth);
        }
        
        // Continuously spawn new tiles at the left edge (-itemWidth)
        const spawnInterval = (itemWidth / width) * duration * 1000;
        setInterval(() => {
            spawnFlowTile(rowEl, type, itemWidth, width, duration, -itemWidth);
        }, spawnInterval);
        
        container.appendChild(rowEl);
    }
}

function spawnFlowTile(rowEl, type, itemWidth, screenWidth, duration, startX) {
    const tile = document.createElement('div');
    tile.className = 'flow-tile';
    tile.style.width = `${itemWidth}px`;
    tile.style.height = '100%';
    tile.style.position = 'absolute';
    tile.style.left = '0';
    tile.style.top = '0';
    
    const img = document.createElement('img');
    const src = getRandomArtwork(type);
    img.src = src;
    img.setAttribute('data-original-src', src);
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.border = '1px solid rgba(0,0,0,0.5)';
    img.style.backgroundColor = '#222';
    
    tile.appendChild(img);
    rowEl.appendChild(tile);
    
    const speed = screenWidth / duration; 
    const distanceToTravel = (screenWidth + itemWidth) - startX;
    const travelTime = distanceToTravel / speed;
    
    const anim = tile.animate([
        { transform: `translateX(${startX}px)` },
        { transform: `translateX(${screenWidth + itemWidth}px)` }
    ], {
        duration: travelTime * 1000,
        easing: 'linear',
        fill: 'forwards'
    });
    
    anim.onfinish = () => {
        activeArtworks.delete(img.getAttribute('data-original-src'));
        tile.remove();
    };
}

function flipRandomTile() {
    if (tiles.length === 0) return;
    const availableTiles = tiles.filter(t => !t.el.classList.contains('flipping'));
    if (availableTiles.length === 0) return;
    const tile = availableTiles[Math.floor(Math.random() * availableTiles.length)];
    
    tile.el.classList.add('flipping');
    tile.isFlipped = !tile.isFlipped;
    
    if (tile.isFlipped) {
        tile.el.classList.add('is-flipped');
        setTimeout(() => {
            tile.imgFront.classList.remove('loaded');
            const prevSrc = tile.imgFront.getAttribute('data-original-src');
            const newSrc = getRandomArtwork(tile.type, prevSrc);
            tile.imgFront.src = newSrc;
            tile.imgFront.setAttribute('data-original-src', newSrc);
        }, 300);
    } else {
        tile.el.classList.remove('is-flipped');
        setTimeout(() => {
            tile.imgBack.classList.remove('loaded');
            const prevSrc = tile.imgBack.getAttribute('data-original-src');
            const newSrc = getRandomArtwork(tile.type, prevSrc);
            tile.imgBack.src = newSrc;
            tile.imgBack.setAttribute('data-original-src', newSrc);
        }, 300);
    }
    
    setTimeout(() => {
        tile.el.classList.remove('flipping');
    }, 1200);
}

function startFlipping() {
    const flipCount = Math.max(1, Math.floor((cols * rows) / 20));
    const speedLevel = window.flipSpeed || 3;
    let baseInterval = 1500, randomRange = 1000;
    if (speedLevel === 1) { baseInterval = 4500; randomRange = 3000; }
    else if (speedLevel === 2) { baseInterval = 3000; randomRange = 2000; }
    else if (speedLevel === 4) { baseInterval = 750; randomRange = 500; }
    else if (speedLevel === 5) { baseInterval = 300; randomRange = 200; }
    
    for (let i = 0; i < flipCount; i++) {
        setTimeout(() => {
            setInterval(flipRandomTile, baseInterval + Math.random() * randomRange);
        }, Math.random() * baseInterval);
    }
}

let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        if (animationType === 1) initFlowGrid();
        else initFlipGrid();
    }, 500);
});

async function init() {
    const container = document.getElementById('mosaic-container');
    container.innerHTML = '<div style="color: #666; display: flex; align-items: center; justify-content: center; height: 100vh; font-family: sans-serif; font-size: 1.5rem; letter-spacing: 2px;">LOADING...</div>';

    await fetchArtworks();
    
    if (animationType === 1) {
        initFlowGrid();
    } else {
        initFlipGrid();
        startFlipping();
    }
}

init();

// Fix focus issue: allow exiting screensaver via key or click inside WebView2
window.addEventListener('keydown', () => { if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage('exit'); });
window.addEventListener('mousedown', () => { if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage('exit'); });
window.addEventListener('mousemove', () => { if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage('mousemove'); });

