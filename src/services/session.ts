import { askConfirm } from '../stores/confirm-dialog';
import { applyAccountSessionChange } from '../stores/auth';
import { showToast } from '../stores/toast';

/** «Выйти» из меню аватара: то же подтверждение и тот же выход, что в редакторе профиля. */
export async function logoutWithConfirm(login?: string | null): Promise<boolean> {
  const who = login?.trim();
  const ok = await askConfirm({
    title: who ? `Выход из аккаунта ${who}` : 'Выход из аккаунта',
    message: `${who ? `Выйти из аккаунта «${who}»` : 'Выйти из текущего аккаунта'} и убрать его из списка быстрой смены? Вернуться в него можно будет только с повторным вводом данных.`,
    confirmLabel: 'Выйти',
    cancelLabel: 'Отмена',
    danger: true,
  });
  if (!ok) return false;
  try {
    await window.anixApi?.auth?.logout?.();
    await applyAccountSessionChange();
    return true;
  } catch {
    showToast('Не удалось выйти', 'err');
    return false;
  }
}
