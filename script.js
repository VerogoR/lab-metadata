const fileInput = document.getElementById('fileInput');
const folderInput = document.getElementById('folderInput');
const errorMessage = document.getElementById('errorMessage');
const fileInfo = document.getElementById('fileInfo');
const progressContainer = document.getElementById('progressContainer');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const cancelBtn = document.getElementById('cancelBtn');
const results = document.getElementById('results');
const resultsBody = document.getElementById('resultsBody');
const summary = document.getElementById('summary');
const processedCount = document.getElementById('processedCount');
const processingTime = document.getElementById('processingTime');
const totalSize = document.getElementById('totalSize');
const searchInput = document.getElementById('searchInput');
const shownCount = document.getElementById('shownCount');
const totalCount = document.getElementById('totalCount');
const noResults = document.getElementById('noResults');

let fileData = [];
let filteredData = [];
let sortColumn = 'name';
let sortDirection = 'asc';
let isProcessing = false;
let cancelRequested = false;

function init() {
    setupEventListeners();
    updateUI();
}

function setupEventListeners() {
    fileInput.addEventListener('change', handleFileSelection);
    folderInput.addEventListener('change', handleFileSelection);
    cancelBtn.addEventListener('click', cancelProcessing);
    searchInput.addEventListener('input', filterResults);
    
    const uploadSection = document.querySelector('.upload-section');
    uploadSection.addEventListener('dragover', handleDragOver);
    uploadSection.addEventListener('dragleave', handleDragLeave);
    uploadSection.addEventListener('drop', handleDrop);
    
    document.querySelectorAll('th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const column = th.dataset.sort;
            sortTable(column);
        });
    });
}

function updateUI() {
    const hasData = fileData.length > 0;
    
    if (hasData) {
        results.style.display = 'block';
        summary.style.display = 'block';
        noResults.style.display = 'none';
        updateTable();
        updateSummary();
    } else {
        results.style.display = 'none';
        summary.style.display = 'none';
        noResults.style.display = 'block';
    }
}

function handleFileSelection(event) {
    errorMessage.textContent = '';
    const files = event.target.files;
    
    if (files.length === 0) return;
    
    if (files.length > 100000) {
        errorMessage.textContent = 'Превышено максимальное количество файлов (100000)';
        return;
    }
    
    fileInfo.textContent = `Выбрано файлов: ${files.length}`;
    processFiles(files);
}

function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    document.querySelector('.upload-section').classList.add('drag-over');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    document.querySelector('.upload-section').classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    document.querySelector('.upload-section').classList.remove('drag-over');
    
    const files = Array.from(e.dataTransfer.files).filter(file => 
        /\.(jpg|jpeg|gif|tif|tiff|bmp|png|pcx)$/i.test(file.name)
    );
    
    if (files.length === 0) {
        errorMessage.textContent = 'Нет подходящих графических файлов';
        return;
    }
    
    const dataTransfer = new DataTransfer();
    files.forEach(file => dataTransfer.items.add(file));
    
    fileInput.files = dataTransfer.files;
    fileInfo.textContent = `Выбрано файлов: ${files.length}`;
    processFiles(files);
}

async function processFiles(files) {
    if (isProcessing) {
        errorMessage.textContent = 'Обработка уже выполняется';
        return;
    }
    
    const startTime = performance.now();
    isProcessing = true;
    cancelRequested = false;
    progressContainer.style.display = 'block';
    results.style.display = 'none';
    summary.style.display = 'none';
    noResults.style.display = 'none';
    
    fileData = [];
    filteredData = [];
    resultsBody.innerHTML = '';
    errorMessage.textContent = '';
    
    let totalFileSize = 0;
    
    try {
        for (let i = 0; i < files.length; i++) {
            if (cancelRequested) break;
            
            const file = files[i];
            totalFileSize += file.size;
            
            const progress = Math.round((i / files.length) * 100);
            progressBar.style.width = `${progress}%`;
            progressText.textContent = `${progress}%`;
            
            try {
                console.log(`Обработка файла: ${file.name}`);
                const data = await extractImageData(file);
                fileData.push(data);
                console.log(`Файл обработан: ${file.name}`, data);
            } catch (error) {
                console.error(`Ошибка обработки файла ${file.name}:`, error);
                fileData.push({
                    name: file.name,
                    width: 'Ошибка',
                    height: 'Ошибка',
                    resolution: 'Ошибка',
                    depth: 'Ошибка',
                    compression: 'Ошибка',
                    size: (file.size / 1024).toFixed(2) + ' KB',
                    fileType: file.type || getFileTypeFromName(file.name),
                    rawSize: file.size
                });
            }
            
            if (i % 5 === 0) {
                await new Promise(resolve => setTimeout(resolve, 0));
            }
        }
        
        isProcessing = false;
        
        if (cancelRequested) {
            progressContainer.style.display = 'none';
            errorMessage.textContent = 'Обработка отменена';
            return;
        }
        
        progressBar.style.width = '100%';
        progressText.textContent = '100%';
        
        const endTime = performance.now();
        const totalTime = Math.round(endTime - startTime);
        
        totalSize.textContent = (totalFileSize / (1024 * 1024)).toFixed(2);
        processingTime.textContent = totalTime;
        processedCount.textContent = fileData.length;
        
        console.log(`Обработка завершена. Файлов: ${fileData.length}`);
        
        setTimeout(() => {
            progressContainer.style.display = 'none';
            updateUI();
        }, 300);
        
    } catch (error) {
        console.error('Ошибка при обработке файлов:', error);
        errorMessage.textContent = 'Произошла ошибка при обработке файлов';
        isProcessing = false;
        progressContainer.style.display = 'none';
    }
}

function cancelProcessing() {
    cancelRequested = true;
    isProcessing = false;
    progressContainer.style.display = 'none';
    errorMessage.textContent = 'Обработка отменена';
}

function extractImageData(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = function(e) {
            const arrayBuffer = e.target.result;
            const uint8Array = new Uint8Array(arrayBuffer);
            const blob = new Blob([uint8Array], { type: file.type });
            const url = URL.createObjectURL(blob);
            
            const img = new Image();
            img.onload = function() {
                const basicData = {
                    name: file.name,
                    width: img.width,
                    height: img.height,
                    resolution: getResolutionFromFile(uint8Array, file.type, file.name),
                    depth: getColorDepth(uint8Array, file.type, file.name),
                    compression: getCompression(uint8Array, file.type, file.name),
                    size: (file.size / 1024).toFixed(2) + ' KB',
                    fileType: file.type || getFileTypeFromName(file.name),
                    rawSize: file.size
                };
                
                URL.revokeObjectURL(url);
                resolve(basicData);
            };
            
            img.onerror = function() {
                URL.revokeObjectURL(url);
                reject(new Error('Не удалось загрузить изображение'));
            };
            
            img.src = url;
        };
        
        reader.onerror = function() {
            reject(new Error('Не удалось прочитать файл'));
        };
        
        reader.readAsArrayBuffer(file);
    });
}

function getFileTypeFromName(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const typeMap = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'gif': 'image/gif',
        'tif': 'image/tiff',
        'tiff': 'image/tiff',
        'bmp': 'image/bmp',
        'png': 'image/png',
        'pcx': 'image/x-pcx'
    };
    return typeMap[ext] || 'unknown';
}

function getResolutionFromFile(uint8Array, fileType, fileName) {
    try {
        const type = (fileType || getFileTypeFromName(fileName)).toLowerCase();
        if (type === 'image/jpeg') {
            const r = parseJpegDpi(uint8Array);
            return r || 'Не определено';
        }
        if (type === 'image/png') {
            const r = parsePngDpi(uint8Array);
            return r || 'Не определено';
        }
        if (type === 'image/gif') {
            return 'Не определено';
        }
        if (type === 'image/bmp') {
            const r = parseBmpDpi(uint8Array);
            return r || 'Не определено';
        }
        if (type === 'image/tiff') {
            const r = parseTiffDpi(uint8Array);
            return r || 'Не определено';
        }
        if (type === 'image/x-pcx') {
            const r = parsePcxDpi(uint8Array);
            return r || 'Не определено';
        }
        return 'Не определено';
    } catch (e) {
        return 'Не определено';
    }
}

function getColorDepth(uint8Array, fileType, fileName) {
    try {
        const type = (fileType || getFileTypeFromName(fileName)).toLowerCase();
        if (type === 'image/jpeg') {
            const d = getJpegDepth(uint8Array);
            return d ? d + ' бит' : 'Не определено';
        }
        if (type === 'image/png') {
            const d = getPngDepth(uint8Array);
            return d ? d + ' бит' : 'Не определено';
        }
        if (type === 'image/gif') {
            const d = getGifDepth(uint8Array);
            return d ? d + ' бит' : 'Не определено';
        }
        if (type === 'image/bmp') {
            const d = getBmpDepth(uint8Array);
            return d ? d + ' бит' : 'Не определено';
        }
        if (type === 'image/tiff') {
            const d = getTiffDepth(uint8Array);
            return d ? d + ' бит' : 'Не определено';
        }
        if (type === 'image/x-pcx') {
            const d = getPcxDepth(uint8Array);
            return d ? d + ' бит' : 'Не определено';
        }
        return 'Не определено';
    } catch (e) {
        return 'Ошибка определения';
    }
}

function readUint16LE(u8, off) {
    return (u8[off] | (u8[off + 1] << 8)) >>> 0;
}

function readUint32LE(u8, off) {
    return (u8[off] | (u8[off + 1] << 8) | (u8[off + 2] << 16) | (u8[off + 3] << 24)) >>> 0;
}

function readUint16BE(u8, off) {
    return ((u8[off] << 8) | u8[off + 1]) >>> 0;
}

function readUint32BE(u8, off) {
    return ((u8[off] << 24) | (u8[off + 1] << 16) | (u8[off + 2] << 8) | u8[off + 3]) >>> 0;
}

function parseJpegDpi(u8) {
    let i = 0;
    if (!(u8[0] === 0xFF && u8[1] === 0xD8)) return null;
    i = 2;
    while (i + 3 < u8.length) {
        if (u8[i] !== 0xFF) { i++; continue; }
        const marker = u8[i + 1];
        const len = readUint16BE(u8, i + 2);
        if (len < 2) return null;
        if (marker === 0xE0) {
            const start = i + 4;
            if (start + 11 < u8.length && u8[start] === 0x4A && u8[start + 1] === 0x46 && u8[start + 2] === 0x49 && u8[start + 3] === 0x46 && u8[start + 4] === 0x00) {
                const units = u8[start + 7];
                const xDen = readUint16BE(u8, start + 8);
                const yDen = readUint16BE(u8, start + 10);
                if (units === 1) {
                    return xDen === yDen ? xDen + ' dpi' : (xDen + 'x' + yDen + ' dpi');
                }
                if (units === 2) {
                    const x = Math.round(xDen * 2.54);
                    const y = Math.round(yDen * 2.54);
                    return x === y ? x + ' dpi' : (x + 'x' + y + ' dpi');
                }
            }
        }
        i += 2 + len;
    }
    return null;
}

function parsePngDpi(u8) {
    if (u8.length < 29) return null;
    const sig = [137,80,78,71,13,10,26,10];
    for (let k = 0; k < 8; k++) if (u8[k] !== sig[k]) return null;
    let off = 8;
    while (off + 8 <= u8.length) {
        const length = readUint32BE(u8, off); off += 4;
        const type = String.fromCharCode(u8[off], u8[off + 1], u8[off + 2], u8[off + 3]); off += 4;
        if (type === 'pHYs') {
            if (length < 9 || off + length > u8.length) return null;
            const xppm = readUint32BE(u8, off);
            const yppm = readUint32BE(u8, off + 4);
            const unit = u8[off + 8];
            if (unit === 1) {
                const x = Math.round(xppm / 39.3701);
                const y = Math.round(yppm / 39.3701);
                return x === y ? x + ' dpi' : (x + 'x' + y + ' dpi');
            }
            return null;
        }
        off += length + 4;
        if (type === 'IEND') break;
    }
    return null;
}

function readInt32LE(u8, off) {
    return (u8[off] | (u8[off + 1] << 8) | (u8[off + 2] << 16) | (u8[off + 3] << 24)) | 0;
}

function parseBmpDpi(u8) {
    if (u8.length < 54) return null;
    if (u8[0] !== 0x42 || u8[1] !== 0x4D) return null;
    const dibOff = 14;
    const dibSize = readUint32LE(u8, dibOff);
    if (dibSize < 40) return null;

    let xppm = readInt32LE(u8, dibOff + 24);
    let yppm = readInt32LE(u8, dibOff + 28);
    xppm = Math.abs(xppm);
    yppm = Math.abs(yppm);

    if (!xppm && !yppm) {
        return '96 dpi';
    }
    if (!xppm) xppm = yppm;
    if (!yppm) yppm = xppm;

    const x = Math.round(xppm / 39.3701);
    const y = Math.round(yppm / 39.3701);
    return x === y ? `${x} dpi` : `${x}x${y} dpi`;
}

function parseTiffDpi(u8) {
    if (u8.length < 8) return null;
    const le = (u8[0] === 0x49 && u8[1] === 0x49);
    const be = (u8[0] === 0x4D && u8[1] === 0x4D);
    if (!le && !be) return null;
    const rd16 = le ? readUint16LE : readUint16BE;
    const rd32 = le ? readUint32LE : readUint32BE;
    const magic = rd16(u8, 2);
    if (magic !== 42) return null;
    let ifdOff = rd32(u8, 4);
    if (ifdOff <= 0 || ifdOff + 2 > u8.length) return null;
    const count = rd16(u8, ifdOff);
    let xRes = null, yRes = null, unit = 2;
    for (let n = 0; n < count; n++) {
        const base = ifdOff + 2 + n * 12;
        if (base + 12 > u8.length) break;
        const tag = rd16(u8, base);
        const type = rd16(u8, base + 2);
        const countVals = rd32(u8, base + 4);
        const valueOff = base + 8;
        let valPtr = rd32(u8, valueOff);
        if (type === 3 && countVals === 1) { valPtr = valueOff; }
        if (tag === 296) {
            let v = 2;
            if (type === 3) v = le ? u8[valueOff] | (u8[valueOff + 1] << 8) : ((u8[valueOff] << 8) | u8[valueOff + 1]);
            else if (type === 4) v = rd32(u8, valueOff);
            unit = v;
        } else if (tag === 282 || tag === 283) {
            if (type === 5 && valPtr + 8 <= u8.length) {
                const num = rd32(u8, valPtr);
                const den = rd32(u8, valPtr + 4) || 1;
                const val = num / den;
                if (tag === 282) xRes = val; else yRes = val;
            }
        }
    }
    if (xRes && yRes) {
        if (unit === 3) {
            const x = Math.round(xRes * 2.54);
            const y = Math.round(yRes * 2.54);
            return x === y ? x + ' dpi' : (x + 'x' + y + ' dpi');
        }
        const x = Math.round(xRes);
        const y = Math.round(yRes);
        return x === y ? x + ' dpi' : (x + 'x' + y + ' dpi');
    }
    return null;
}

function parsePcxDpi(u8) {
    if (u8.length < 128) return null;
    if (u8[0] !== 0x0A) return null;
    const hres = readUint16LE(u8, 12);
    const vres = readUint16LE(u8, 14);
    if (!hres || !vres) return null;
    return hres === vres ? hres + ' dpi' : (hres + 'x' + vres + ' dpi');
}

function getJpegDepth(u8) {
    let i = 2;
    while (i + 3 < u8.length) {
        if (u8[i] !== 0xFF) { i++; continue; }
        const marker = u8[i + 1];
        const len = readUint16BE(u8, i + 2);
        if (marker >= 0xC0 && marker <= 0xC3) {
            const start = i + 4;
            if (start + 5 < u8.length) {
                const precision = u8[start];
                const components = u8[start + 5];
                return precision * components;
            }
            return null;
        }
        i += 2 + len;
    }
    return null;
}

function getPngDepth(u8) {
    if (u8.length < 33) return null;
    const sig = [137,80,78,71,13,10,26,10];
    for (let k = 0; k < 8; k++) if (u8[k] !== sig[k]) return null;
    const ihdrType = String.fromCharCode(u8[12], u8[13], u8[14], u8[15]);
    if (ihdrType !== 'IHDR') return null;
    const bitDepth = u8[24];
    const colorType = u8[25];
    if (colorType === 0) return bitDepth;
    if (colorType === 2) return 3 * bitDepth;
    if (colorType === 3) return bitDepth;
    if (colorType === 4) return 2 * bitDepth;
    if (colorType === 6) return 4 * bitDepth;
    return null;
}

function getGifDepth(u8) {
    if (u8.length < 13) return null;
    if (!(u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46)) return null;
    const packed = u8[10];
    const colorResolution = ((packed >> 4) & 0x07) + 1;
    return colorResolution;
}

function getBmpDepth(u8) {
    if (u8.length < 28) return null;
    if (u8[0] !== 0x42 || u8[1] !== 0x4D) return null;
    const dibOff = 14;
    const dibSize = readUint32LE(u8, dibOff);
    if (dibSize < 16) return null;
    const bitCountOff = dibOff + (dibSize >= 40 ? 14 : 12);
    const bitCount = readUint16LE(u8, bitCountOff);
    return bitCount || null;
}

function getTiffDepth(u8) {
    if (u8.length < 8) return null;
    const le = (u8[0] === 0x49 && u8[1] === 0x49);
    const be = (u8[0] === 0x4D && u8[1] === 0x4D);
    if (!le && !be) return null;
    const rd16 = le ? readUint16LE : readUint16BE;
    const rd32 = le ? readUint32LE : readUint32BE;
    const magic = rd16(u8, 2);
    if (magic !== 42) return null;
    let ifdOff = rd32(u8, 4);
    if (ifdOff <= 0 || ifdOff + 2 > u8.length) return null;
    const count = rd16(u8, ifdOff);
    let bitsPerSample = null;
    let samplesPerPixel = null;
    for (let n = 0; n < count; n++) {
        const base = ifdOff + 2 + n * 12;
        if (base + 12 > u8.length) break;
        const tag = rd16(u8, base);
        const type = rd16(u8, base + 2);
        const countVals = rd32(u8, base + 4);
        const valueOff = base + 8;
        const valPtr = rd32(u8, valueOff);
        if (tag === 258) {
            if (type === 3 && countVals === 1) {
                bitsPerSample = le ? (u8[valueOff] | (u8[valueOff + 1] << 8)) : ((u8[valueOff] << 8) | u8[valueOff + 1]);
            } else if (type === 3 && countVals > 1 && valPtr + 2 * countVals <= u8.length) {
                let sum = 0;
                for (let i = 0; i < countVals; i++) {
                    const off = valPtr + i * 2;
                    sum += le ? (u8[off] | (u8[off + 1] << 8)) : ((u8[off] << 8) | u8[off + 1]);
                }
                bitsPerSample = sum;
            } else if (type === 4 && countVals === 1) {
                bitsPerSample = rd32(u8, valueOff);
            }
        } else if (tag === 277) {
            if (type === 3 && countVals === 1) {
                samplesPerPixel = le ? (u8[valueOff] | (u8[valueOff + 1] << 8)) : ((u8[valueOff] << 8) | u8[valueOff + 1]);
            } else if (type === 4 && countVals === 1) {
                samplesPerPixel = rd32(u8, valueOff);
            }
        }
    }
    if (bitsPerSample != null) return bitsPerSample;
    if (samplesPerPixel != null) return samplesPerPixel * 8;
    return null;
}

function getPcxDepth(u8) {
    if (u8.length < 128) return null;
    if (u8[0] !== 0x0A) return null;
    const bitsPerPixel = u8[3];
    const numPlanes = u8[65];
    const depth = bitsPerPixel * numPlanes;
    return depth || null;
}

function getCompression(uint8Array, fileType, fileName) {
    if (fileType === 'image/jpeg') {
        return "JPEG";
    } else if (fileType === 'image/png') {
        return "DEFLATE";
    } else if (fileType === 'image/gif') {
        return "LZW";
    } else if (fileType === 'image/tiff') {
        return "Зависит от файла";
    } else if (fileType === 'image/bmp') {
        return "Без сжатия";
    } else if (fileType === 'image/x-pcx') {
        return "RLE";
    }
    return "Неизвестно";
}

function updateTable() {
    console.log('Обновление таблицы, файлов:', fileData.length);
    
    resultsBody.innerHTML = '';
    
    filteredData = [...fileData];
    
    const searchTerm = searchInput.value.toLowerCase();
    if (searchTerm) {
        filteredData = filteredData.filter(file => 
            file.name.toLowerCase().includes(searchTerm)
        );
    }
    
    sortData(filteredData, sortColumn, sortDirection);
    
    filteredData.forEach(data => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${data.name}</td>
            <td>${data.width}</td>
            <td>${data.height}</td>
            <td>${data.resolution}</td>
            <td>${data.depth}</td>
            <td>${data.compression}</td>
            <td>${data.size}</td>
        `;
        resultsBody.appendChild(row);
    });
    
    shownCount.textContent = filteredData.length;
    totalCount.textContent = fileData.length;
    
    updateSortIndicators();
    
    console.log('Таблица обновлена, строк:', filteredData.length);
}

function sortData(data, column, direction) {
    data.sort((a, b) => {
        let valueA = a[column];
        let valueB = b[column];
        
        if (column === 'width' || column === 'height') {
            valueA = parseInt(valueA) || 0;
            valueB = parseInt(valueB) || 0;
        } else if (column === 'size') {
            valueA = a.rawSize;
            valueB = b.rawSize;
        }
        
        if (valueA < valueB) return direction === 'asc' ? -1 : 1;
        if (valueA > valueB) return direction === 'asc' ? 1 : -1;
        return 0;
    });
}

function sortTable(column) {
    if (sortColumn === column) {
        sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        sortColumn = column;
        sortDirection = 'asc';
    }
    
    updateTable();
}

function updateSortIndicators() {
    document.querySelectorAll('th[data-sort]').forEach(th => {
        const icon = th.querySelector('.sort-icon');
        if (th.dataset.sort === sortColumn) {
            icon.textContent = sortDirection === 'asc' ? ' ↑' : ' ↓';
        } else {
            icon.textContent = ' ↕';
        }
    });
}

function filterResults() {
    updateTable();
}

function updateSummary() {
    processedCount.textContent = fileData.length;
    
    if (fileData.length > 0) {
        const totalSizeBytes = fileData.reduce((sum, file) => sum + (file.rawSize || 0), 0);
        totalSize.textContent = (totalSizeBytes / (1024 * 1024)).toFixed(2);
    }
}

document.addEventListener('DOMContentLoaded', init);