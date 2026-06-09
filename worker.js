importScripts('ai.js');

let wasmModule = null;

Module({
    // 【最重要】Emscriptenがスレッドを生成する際、worker.jsではなくai.jsを直接使うように指定
    mainScriptUrlOrBlob: 'ai.js',
    
    // 念のため、wasmやdataファイルの読み込みパスをカレントディレクトリに固定
    locateFile: function(path, prefix) {
        return path;
    },

    printErr: function(text) {
        // C++側のエラーやログをメインスレッドに送信
        postMessage({ type: 'log', text: text + '\n' });
    }
}).then(instance => {
    wasmModule = instance;
    
    // 例: レベル10、4スレッドでAIを初期化
    wasmModule.ccall('init_ai', null, ['number', 'number'], [10, 4]);
    postMessage({ type: 'ready' });
});

onmessage = function(e) {
    if (!wasmModule) return;
    
    if (e.data.type === 'compute') {
        const { myId, boardStr, turn } = e.data;
        const move = wasmModule.ccall(
            'get_best_move', 
            'number', 
            ['number', 'string', 'number'], 
            [myId, boardStr, turn]
        );
        postMessage({ type: 'result', move: move });
    }
};