/** Share buttons: the phone's own share sheet where there is one, and otherwise the link is copied. */
export function sharing() {
  for (const button of document.querySelectorAll('.share')) button.onclick = async (e) => {
    const url = button.href, title = button.dataset.title, label = button.textContent;
    e.preventDefault();
    if (navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({ title, url }).catch(() => {}); // closing the sheet is not an error
    try { await navigator.clipboard.writeText(url); } catch { location.href = url; return; }
    button.textContent = 'Link copied';
    setTimeout(() => { button.textContent = label; }, 2000);
  };
}
