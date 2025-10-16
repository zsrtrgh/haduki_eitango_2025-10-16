document.addEventListener('DOMContentLoaded', () => {
    // --- データ ---
    const wordsData = [
        { "num": 1, "word": "traduce /trəd(j)úːs/", "weblio": "悪口を言う, そしる, 中傷する", "lv": 31 },
        { "num": 2, "word": "adduce /əd(j)úːs/", "weblio": "(…を)(例証として)挙げる, 提示する adduce reasons [evidence] 理由[証拠]を挙げる.", "lv": 22 },
        { "num": 3, "word": "sloppy /slάpi/", "weblio": "薄くて水っぽい", "lv": 10 },
        { "num": 4, "word": "canny /kˈæni/", "weblio": "先の読める, 利口な a canny baseball player 頭のいい野球選手.", "lv": 11 },
        { "num": 5, "word": "cranny /krˈæni/", "weblio": "割れ目, 裂け目 search every (nook and) cranny くまなく捜す.", "lv": 15 },
        { "num": 6, "word": "natty /nˈæṭi/", "weblio": "きちんとした, こざっぱりした, いきな", "lv": 15 },
        { "num": 7, "word": "stanch /stˈɔːntʃ, stάːn tʃ/", "weblio": "止める, 血止めをする", "lv": 24 }
    ];
    const TOTAL_WORDS = wordsData.length;
    
    // --- 状態管理 ---
    const STORAGE_KEY = 'wordClassification_v3';
    let wordStates = {};
    let unclassifiedIndices = [];
    let currentIndex = 0;
    let lastAction = null;

    // --- DOM要素 ---
    const views = document.querySelectorAll('.view');
    const focusModeBtn = document.getElementById('focus-mode-btn');
    const reviewModeBtn = document.getElementById('review-mode-btn');
    const gridModeBtn = document.getElementById('grid-mode-btn');
    const cardFocus = document.getElementById('word-card-focus');
    const progressBar = document.getElementById('progress-bar');
    const counterEl = document.getElementById('counter');
    const finishedMessage = document.getElementById('finished-message');
    const undoBtn = document.getElementById('undo-btn');
    const knownList = document.getElementById('known-list');
    const unknownList = document.getElementById('unknown-list');
    const knownCountEl = document.getElementById('known-count');
    const unknownCountEl = document.getElementById('unknown-count');
    const knownSearch = document.getElementById('known-search');
    const unknownSearch = document.getElementById('unknown-search');
    const cardGridContainer = document.getElementById('card-grid-container');
    const resetBtn = document.getElementById('reset-btn');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    const modalConfirmBtn = document.getElementById('modal-confirm-btn');

    // ===============================================
    // 0. ユーティリティ関数
    // ===============================================
    function stringToHslColor(str, saturation = 80, lightness = 60) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hue = hash % 360;
        return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }

    function parseWord(fullWord) {
        const parts = fullWord.split(/[/／]/);
        const word = parts[0].trim();
        const pronunciation = parts.length > 1 ? `/${parts.slice(1).join('/')}`.trim() : '';
        return { word, pronunciation };
    }

    // ===============================================
    // 1. 初期化と状態管理
    // ===============================================
    const loadState = () => {
        const savedStates = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        unclassifiedIndices = [];
        wordsData.forEach((word, index) => {
            const state = savedStates[word.num] || 'unclassified';
            wordStates[word.num] = state;
            if (state === 'unclassified') {
                unclassifiedIndices.push(index);
            }
        });
    };
    
    const saveState = () => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(wordStates));
    };

    // ===============================================
    // 2. モード切替
    // ===============================================
    const switchMode = (mode) => {
        [focusModeBtn, reviewModeBtn, gridModeBtn].forEach(btn => btn.classList.remove('active'));
        views.forEach(view => view.classList.remove('active'));
    
        if (mode === 'focus') {
            document.getElementById('focus-view').classList.add('active');
            focusModeBtn.classList.add('active');
        } else if (mode === 'review') {
            document.getElementById('review-view').classList.add('active');
            reviewModeBtn.classList.add('active');
            renderReviewLists();
        } else if (mode === 'grid') {
            document.getElementById('grid-view').classList.add('active');
            gridModeBtn.classList.add('active');
            renderGridView();
        }
    };
    
    // ===============================================
    // 3. 集中モードのロジック
    // ===============================================
    const updateFocusUI = () => {
        if (currentIndex >= unclassifiedIndices.length) {
            cardFocus.style.display = 'none';
            finishedMessage.style.display = 'block';
        } else {
            const wordIndex = unclassifiedIndices[currentIndex];
            const data = wordsData[wordIndex];
            const { word, pronunciation } = parseWord(data.word);
            const color = stringToHslColor(word);
            
            cardFocus.innerHTML = `
                <h2><span class="colored-word" style="border-color: ${color};">${word}</span></h2>
                <p class="pronunciation">${pronunciation}</p>
                <p>${data.weblio}</p>
            `;
            cardFocus.style.display = 'flex';
            finishedMessage.style.display = 'none';
            cardFocus.classList.remove('exit-left', 'exit-right');
        }
        updateProgress();
    };

    const updateProgress = () => {
        const classifiedCount = TOTAL_WORDS - (unclassifiedIndices.length - currentIndex);
        const percentage = (classifiedCount / TOTAL_WORDS) * 100;
        progressBar.style.width = `${percentage}%`;
        counterEl.textContent = `${classifiedCount} / ${TOTAL_WORDS}`;
    };

    const classifyWord = (status) => {
        if (currentIndex >= unclassifiedIndices.length) return;
        
        const wordIndex = unclassifiedIndices[currentIndex];
        const wordNum = wordsData[wordIndex].num;

        lastAction = { wordNum: wordNum, prevStatus: wordStates[wordNum] };
        undoBtn.disabled = false;
        
        wordStates[wordNum] = status;
        
        cardFocus.classList.add(status === 'known' ? 'exit-right' : 'exit-left');
        
        currentIndex++;
        saveState();
        setTimeout(updateFocusUI, 200);
    };
    
    const undoLastAction = () => {
        if (!lastAction) return;

        wordStates[lastAction.wordNum] = lastAction.prevStatus;
        currentIndex--;
        updateFocusUI();
        saveState();
        
        lastAction = null;
        undoBtn.disabled = true;
    };

    // ===============================================
    // 4. 一覧モードのロジック
    // ===============================================
    const renderReviewLists = () => {
        const knownFilter = knownSearch.value.toLowerCase();
        const unknownFilter = unknownSearch.value.toLowerCase();

        const knownWords = [];
        const unknownWords = [];
        wordsData.forEach(data => {
            const { word } = parseWord(data.word);
            if (wordStates[data.num] === 'known') {
                if (word.toLowerCase().includes(knownFilter)) knownWords.push(data);
            } else if (wordStates[data.num] === 'unknown') {
                if (word.toLowerCase().includes(unknownFilter)) unknownWords.push(data);
            }
        });

        knownCountEl.textContent = knownWords.length;
        unknownCountEl.textContent = unknownWords.length;

        renderList(knownList, knownWords);
        renderList(unknownList, unknownWords);
    };

    const renderList = (container, items) => {
        container.innerHTML = '';
        items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'list-item';
            const { word, pronunciation } = parseWord(item.word);
            const color = stringToHslColor(word);

            el.innerHTML = `
                <div class="item-summary" data-num="${item.num}">
                    <span class="word colored-word" style="border-color: ${color};">${word}</span>
                    <button class="move-btn" data-num="${item.num}">⇄</button>
                </div>
                <div class="item-details">
                    <p class="pronunciation">${pronunciation}</p>
                    <p class="weblio">${item.weblio}</p>
                    <p class="level">Lv: ${item.lv}</p>
                </div>
            `;
            container.appendChild(el);
        });
    };

    const moveItem = (wordNum) => {
        if (wordStates[wordNum] === 'known') {
            wordStates[wordNum] = 'unknown';
        } else if (wordStates[wordNum] === 'unknown') {
            wordStates[wordNum] = 'known';
        }
        saveState();
        renderReviewLists();
    };

    // ===============================================
    // 4.5 カードモードのロジック
    // ===============================================
    const renderGridView = () => {
        cardGridContainer.innerHTML = '';
        wordsData.forEach(item => {
            const card = document.createElement('div');
            card.className = 'grid-card';
            
            const { word, pronunciation } = parseWord(item.word);
            const color = stringToHslColor(word);
            const isKnown = wordStates[item.num] === 'known';
            const labelText = isKnown ? 'これは知ってる' : 'これは知らない！';
            const labelClass = isKnown ? 'known' : 'unknown';

            card.innerHTML = `
                <h3><span class="colored-word" style="border-color: ${color};">${word}</span></h3>
                <span class="pronunciation">${pronunciation}</span>
                <div class="grid-card-details">
                    <span class="weblio">${item.weblio}</span>
                </div>
                <span class="level">Lv: ${item.lv}</span>
                <div class="toggle-switch-container">
                    <label class="toggle-switch">
                        <input type="checkbox" data-num="${item.num}" ${isKnown ? 'checked' : ''}>
                        <span class="slider"></span>
                    </label>
                    <span class="toggle-label-text ${labelClass}">${labelText}</span>
                </div>
            `;
            cardGridContainer.appendChild(card);
        });
    };

    // ===============================================
    // 5. イベントリスナー設定
    // ===============================================
    focusModeBtn.addEventListener('click', () => switchMode('focus'));
    reviewModeBtn.addEventListener('click', () => switchMode('review'));
    gridModeBtn.addEventListener('click', () => switchMode('grid'));
    
    document.getElementById('known-btn').addEventListener('click', () => classifyWord('known'));
    document.getElementById('unknown-btn').addEventListener('click', () => classifyWord('unknown'));
    undoBtn.addEventListener('click', undoLastAction);

    document.addEventListener('keydown', (e) => {
        if (document.getElementById('focus-view').classList.contains('active')) {
             if (e.key === 'ArrowRight') classifyWord('known');
             if (e.key === 'ArrowLeft') classifyWord('unknown');
             if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
                 undoLastAction();
             }
        }
    });

    knownSearch.addEventListener('input', renderReviewLists);
    unknownSearch.addEventListener('input', renderReviewLists);
    
    document.getElementById('review-view').addEventListener('click', (e) => {
        if (e.target.classList.contains('move-btn')) {
            const num = parseInt(e.target.dataset.num, 10);
            moveItem(num);
            return;
        }
        
        const summary = e.target.closest('.item-summary');
        if (summary) {
            summary.parentElement.classList.toggle('expanded');
        }
    });

    cardGridContainer.addEventListener('change', (e) => {
        if (e.target.type === 'checkbox') {
            const num = parseInt(e.target.dataset.num, 10);
            const isKnown = e.target.checked;
            
            wordStates[num] = isKnown ? 'known' : 'unknown';
            saveState();

            const label = e.target.closest('.toggle-switch-container').querySelector('.toggle-label-text');
            if (isKnown) {
                label.textContent = 'これは知ってる';
                label.className = 'toggle-label-text known';
            } else {
                label.textContent = 'これは知らない！';
                label.className = 'toggle-label-text unknown';
            }
        }
    });

    document.getElementById('download-btn').addEventListener('click', () => {
        const unknownWords = wordsData.filter(word => wordStates[word.num] === 'unknown');
        if (unknownWords.length === 0) {
            alert('「知らない」に分類された単語がありません。');
            return;
        }
        const jsonString = JSON.stringify(unknownWords, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'unknown_words.json';
        a.click();
        URL.revokeObjectURL(url);
    });

    resetBtn.addEventListener('click', () => {
        modalOverlay.classList.remove('hidden');
    });
    modalCancelBtn.addEventListener('click', () => {
        modalOverlay.classList.add('hidden');
    });
    modalConfirmBtn.addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        location.reload();
    });

    // ===============================================
    // 6. アプリケーション起動
    // ===============================================
    loadState();
    updateFocusUI();
    switchMode('focus');
});