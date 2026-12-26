import { CheckCircle2, Eye, EyeOff, KeyRound } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Field, FieldLabel } from "../ui/field";
import { Input } from "../ui/input";

export function PasswordResetModal({ user, onClose, onSubmit }) {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const valid = value.length >= 12;

  const submit = async (event) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      await onSubmit(value);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        className="password-modal max-w-[560px]! sm:rounded-lg!"
        onEscapeKeyDown={(event) => {
          if (saving) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (saving) event.preventDefault();
        }}
      >
        <DialogHeader>
          <span className="password-modal-icon">
            <KeyRound size={21} />
          </span>
          <DialogTitle>Atur ulang kata sandi</DialogTitle>
          <DialogDescription>
            Buat kata sandi awal baru untuk <b>{user.nama}</b> ({user.username}
            ). Pengguna wajib menggantinya saat login.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <Field>
            <FieldLabel htmlFor="password-reset-value">
              Kata sandi baru
            </FieldLabel>
            <span className="password-modal-secret">
              <Input
                id="password-reset-value"
                autoFocus
                type={visible ? "text" : "password"}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                minLength={12}
                autoComplete="new-password"
                placeholder="Minimal 12 karakter"
                required
              />
              <button
                type="button"
                onClick={() => setVisible((current) => !current)}
                aria-label={
                  visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                }
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </Field>
          <div className={`password-rule ${valid ? "is-valid" : ""}`}>
            <CheckCircle2 size={15} />
            <span>
              {valid
                ? "Kata sandi memenuhi syarat"
                : `${value.length}/12 karakter minimum`}
            </span>
          </div>
          <DialogFooter>
            <button
              type="button"
              className="password-cancel"
              onClick={onClose}
              disabled={saving}
            >
              Batal
            </button>
            <button
              type="submit"
              className="password-save"
              disabled={!valid || saving}
            >
              {saving ? "Menyimpan..." : "Simpan kata sandi"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
