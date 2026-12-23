import type Phaser from 'phaser';
import { cleanNick, NICK_MAX, okNick } from '../board/codec';
import { t } from '../i18n';

const BTN =
  'flex:1;height:48px;border-radius:12px;font:700 17px system-ui,sans-serif;cursor:pointer;touch-action:manipulation;';

/** Ad yazma penceresi (gerçek HTML girişi: telefonun klavyesi açılsın). Vazgeçilirse null. */
export function askNick(scene: Phaser.Scene, current: string): Promise<string | null> {
  return new Promise((resolve) => {
    // Oyunun klavye kısayolları yazarken devre dışı
    scene.input.enabled = false;
    scene.input.keyboard?.disableGlobalCapture();

    const openedAt = performance.now();
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:10;background:rgba(7,5,11,.82);display:flex;justify-content:center;align-items:flex-start;padding:14vh 16px 0;';
    const card = document.createElement('form');
    card.style.cssText =
      'width:100%;max-width:340px;box-sizing:border-box;background:#1a1424;border:2px solid #8b5cf6;border-radius:16px;padding:20px;color:#efe6d6;font:500 15px system-ui,sans-serif;';
    const title = document.createElement('div');
    title.textContent = t(current ? 'board.rename' : 'board.join');
    title.style.cssText = 'font-size:20px;font-weight:800;color:#c4a8ff;margin-bottom:12px;';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = current;
    input.maxLength = NICK_MAX;
    input.placeholder = 'A-Z 0-9';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'characters');
    input.setAttribute('aria-label', t('board.join'));
    input.enterKeyHint = 'done';
    input.style.cssText =
      'width:100%;box-sizing:border-box;height:52px;border-radius:12px;border:2px solid #5b4630;background:#0d0a14;color:#e8b04a;font:800 24px system-ui,sans-serif;letter-spacing:2px;text-align:center;text-transform:uppercase;user-select:text;-webkit-user-select:text;touch-action:auto;outline:none;';
    const note = document.createElement('div');
    note.textContent = t('board.nameNote');
    note.style.cssText = 'margin:12px 0 16px;color:#b9ad9c;line-height:1.35;';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = t('board.cancel');
    cancel.style.cssText = `${BTN}background:#1a1424;border:2px solid #6b5b70;color:#b9ad9c;`;
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.textContent = t('board.save');
    ok.style.cssText = `${BTN}background:#2a1d10;border:2px solid #e8b04a;color:#e8b04a;`;
    row.append(cancel, ok);
    card.append(title, input, note, row);
    wrap.append(card);

    const close = (v: string | null): void => {
      wrap.remove();
      scene.input.keyboard?.enableGlobalCapture();
      // Pencereyi kapatan dokunuş alttaki düğmeye de basmasın
      setTimeout(() => (scene.input.enabled = true), 80);
      resolve(v);
    };
    // Tuşlar oyuna (pencereye) ulaşmasın
    for (const e of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'touchstart', 'touchend'])
      wrap.addEventListener(e, (ev) => ev.stopPropagation());
    wrap.addEventListener('keydown', (ev) => ev.key === 'Escape' && close(null));
    cancel.addEventListener('click', () => close(null));
    input.addEventListener('input', () => {
      note.textContent = t('board.nameNote');
      note.style.color = '#b9ad9c';
    });
    card.addEventListener('submit', (ev) => {
      ev.preventDefault();
      // Pencereyi açan Enter basışı formu da göndermesin
      if (performance.now() - openedAt < 300) return;
      const n = cleanNick(input.value);
      if (okNick(n)) {
        close(n);
        return;
      }
      input.value = n;
      note.textContent = t('board.nameBad');
      note.style.color = '#ff6a80';
      input.focus();
    });
    document.body.append(wrap);
    input.focus();
    input.select();
  });
}
