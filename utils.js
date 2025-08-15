// ===== utils.js (shared) =====

// UUID v4 generator
function generateUUID(){
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c=>{
    const r = Math.random()*16|0, v = c==='x'? r : (r&0x3|0x8);
    return v.toString(16);
  });
}

// Debounce
function debounce(fn, wait){
  let t; return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn.apply(this,args), wait); };
}

// Date helpers (dd/mm/yyyy)
function parseDateDMY(str){
  if(!str) return null;
  const [dd,mm,yyyy] = str.split('/').map(n=>parseInt(n,10));
  if(!dd||!mm||!yyyy) return null;
  return new Date(yyyy, mm-1, dd);
}
function formatDateDMY(date){
  if(!(date instanceof Date)) return '';
  const dd = String(date.getDate()).padStart(2,'0');
  const mm = String(date.getMonth()+1).padStart(2,'0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
function toISODate(dmy){
  const d = parseDateDMY(dmy);
  if(!d) return '';
  return d.toISOString().slice(0,10);
}
function fromISODate(iso){
  if(!iso) return '';
  const d = new Date(iso + 'T00:00:00'); // Add time to avoid timezone issues
  return formatDateDMY(d);
}
function formatDayShort(d){
  return d.getDate(); // only day number, header tooltip holds full
}

// diff days inclusive
function diffDays(a,b){
  const A = Date.UTC(a.getFullYear(),a.getMonth(),a.getDate());
  const B = Date.UTC(b.getFullYear(),b.getMonth(),b.getDate());
  return Math.floor((B-A)/(1000*60*60*24));
}

// Download page as image
function downloadPageAsImage(filename='download.png'){
  html2canvas(document.body, { scrollY: -window.scrollY }).then(canvas=>{
    canvas.toBlob(blob=>{
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });
}

// Custom Alert/Confirm/Prompt modals (replacing native ones)
// These functions are added to utils.js for shared access
function createModal(type, message, defaultValue = '') {
    return new Promise(resolve => {
        const modalOverlay = document.createElement('div');
        modalOverlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.6); display: flex; justify-content: center; align-items: center;
            z-index: 1000;
        `;
        const modalContent = document.createElement('div');
        modalContent.style.cssText = `
            background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            max-width: 400px; text-align: center;
        `;
        modalContent.innerHTML = `<p>${message}</p>`;

        if (type === 'prompt') {
            const input = document.createElement('input');
            input.type = 'text';
            input.value = defaultValue;
            input.style.cssText = 'width: 100%; padding: 8px; margin-bottom: 15px; border: 1px solid #ccc; border-radius: 8px;';
            modalContent.appendChild(input);
        }

        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = 'display: flex; justify-content: center; gap: 10px; margin-top: 15px;';

        const okButton = document.createElement('button');
        okButton.textContent = 'OK';
        okButton.className = 'btn btn-primary';
        okButton.onclick = () => {
            document.body.removeChild(modalOverlay);
            if (type === 'prompt') {
                resolve(modalContent.querySelector('input').value);
            } else {
                resolve(true);
            }
        };
        buttonContainer.appendChild(okButton);

        if (type === 'confirm' || type === 'prompt') {
            const cancelButton = document.createElement('button');
            cancelButton.textContent = 'Cancel';
            cancelButton.className = 'btn btn-secondary';
            cancelButton.onclick = () => {
                document.body.removeChild(modalOverlay);
                resolve(null); // Return null for prompt if cancelled
            };
            buttonContainer.appendChild(cancelButton);
        }

        modalContent.appendChild(buttonContainer);
        modalOverlay.appendChild(modalContent);
        document.body.appendChild(modalOverlay);

        if (type === 'prompt') {
            input.focus();
        } else {
            okButton.focus();
        }
    });
}

// Expose these global functions so script.js can use them
window.showCustomAlert = (message) => createModal('alert', message);
window.showCustomConfirm = (message) => createModal('confirm', message);
window.showCustomPrompt = (message, defaultValue = '') => createModal('prompt', message, defaultValue);