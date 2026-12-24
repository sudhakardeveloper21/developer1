import { FormEvent, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../hooks/useSession";
import { api, apiUpload } from "../../api";
import { Avatar } from "../../components/Avatar";
import { ClientLogo } from "../../components/identity";
import { Button, Card, Field, Input, LoadingState, Modal, PasswordInput, Select } from "../../components/ui";
import { useToast } from "../../components/Toast";
import { daysInMonth, formatDisplayDate } from "../../lib/greeting";
import { displayRole } from "../../utils/role";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function splitDob(value?: string) {
  const [year = "", month = "", day = ""] = (value || "").split("-");
  return { year, month, day };
}

async function cropSquare(file: File, zoom: number) {
  const bitmap = await createImageBitmap(file);
  const size = Math.min(bitmap.width, bitmap.height) / zoom;
  const sx = (bitmap.width - size) / 2;
  const sy = (bitmap.height - size) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to prepare the image.");
  context.drawImage(bitmap, sx, sy, size, size, 0, 0, 512, 512);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type || "image/jpeg", 0.92));
  if (!blob) throw new Error("Unable to prepare the image.");
  const ext = file.name.toLowerCase().endsWith(".png") ? "png" : file.name.toLowerCase().endsWith(".webp") ? "webp" : "jpg";
  return new File([blob], `profile.${ext}`, { type: blob.type });
}

export function ProfilePage() {
  const session = useSession();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableError, setDisableError] = useState("");
  const [sent, setSent] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [preview, setPreview] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [progress, setProgress] = useState<number | undefined>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!session.data) return;
    setFirstName(session.data.firstName || "");
    setLastName(session.data.lastName || "");
    setPhone(session.data.phone || "");
    const dob = splitDob(session.data.dateOfBirth);
    setDay(dob.day);
    setMonth(dob.month);
    setYear(dob.year);
    setPreview("");
    setPendingFile(null);
    setRemovePhoto(false);
    setZoom(1);
  }, [session.data]);

  const savedDob = session.data?.dateOfBirth || "";
  const draftDob = year && month && day ? `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}` : "";
  const dirty = Boolean(
    session.data && (
      firstName !== (session.data.firstName || "")
      || lastName !== (session.data.lastName || "")
      || phone !== (session.data.phone || "")
      || draftDob !== savedDob
      || pendingFile
      || removePhoto
    ),
  );
  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 120 }, (_, index) => String(current - index));
  }, []);
  const dayCount = year && month ? daysInMonth(Number(year), Number(month)) : 31;

  if (session.isLoading || !session.data) return <LoadingState />;

  function restore() {
    if (!session.data) return;
    setFirstName(session.data.firstName || "");
    setLastName(session.data.lastName || "");
    setPhone(session.data.phone || "");
    const dob = splitDob(session.data.dateOfBirth);
    setDay(dob.day);
    setMonth(dob.month);
    setYear(dob.year);
    if (preview) URL.revokeObjectURL(preview);
    setPreview("");
    setPendingFile(null);
    setRemovePhoto(false);
    setZoom(1);
    setError("");
    setProgress(undefined);
  }

  function chooseFile(file?: File) {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setError("Use a JPG, JPEG, PNG or WEBP image.");
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setPendingFile(file);
    setPreview(URL.createObjectURL(file));
    setRemovePhoto(false);
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    setError("");
    try {
      if ((day || month || year) && !(day && month && year)) throw new Error("Select day, month and year for the date of birth.");
      await api("/api/auth/profile", {
        method: "POST",
        body: JSON.stringify({ firstName, lastName, phone, dateOfBirth: draftDob || null }),
      });
      if (pendingFile) {
        const cropped = await cropSquare(pendingFile, zoom);
        const form = new FormData();
        form.set("file", cropped);
        setProgress(0);
        await apiUpload("/api/auth/profile/image", form, setProgress);
      } else if (removePhoto) {
        await api("/api/auth/profile/image/remove", { method: "POST", body: "{}" });
      }
      toast("Profile changes saved.");
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      await session.refetch();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to save profile.";
      setError(message);
      toast(message);
    } finally {
      setSaving(false);
      setProgress(undefined);
    }
  }

  async function sendLink() {
    const result = await api<{ message: string }>("/api/auth/password/change-request", { method: "POST", body: "{}" });
    setSent(true);
    toast(result.message);
  }

  async function disableAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setDisableError("");
    try {
      await api("/api/auth/mfa/disable", {
        method: "POST",
        body: JSON.stringify({ password: form.get("password"), code: form.get("code") }),
      });
      toast("Authentication disabled.");
      setDisableOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      await session.refetch();
    } catch (err) {
      setDisableError(err instanceof Error ? err.message : "Unable to disable authentication.");
    }
  }

  const currentSrc = removePhoto ? "" : preview || session.data.profileImage || "";

  return (
    <section className="space-y-6 pb-24">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F172A]">Profile</h1>
        <p className="mt-1 text-sm text-[#64748B]">Personal information, profile picture and account security.</p>
      </div>
      <form className="space-y-6" onSubmit={save}>
        <Card>
          <h2 className="text-sm font-semibold">Profile picture</h2>
          <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start">
            <Avatar name={session.data.name} src={currentSrc} size={96} />
            <div className="flex-1 space-y-3">
              {preview ? <img src={preview} alt="Selected profile preview" className="h-32 w-32 rounded-xl object-cover" /> : null}
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white">
                  {session.data.profileImage || preview ? "Change Photo" : "Upload Photo"}
                  <input className="sr-only" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={(event) => chooseFile(event.target.files?.[0])} />
                </label>
                {(session.data.profileImage || preview) && !removePhoto ? (
                  <Button type="button" variant="secondary" onClick={() => { setRemovePhoto(true); setPendingFile(null); if (preview) URL.revokeObjectURL(preview); setPreview(""); }}>Remove Photo</Button>
                ) : null}
              </div>
              {pendingFile ? (
                <Field label="Square crop zoom">
                  <input type="range" min={1} max={2} step={0.05} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
                </Field>
              ) : null}
              {typeof progress === "number" ? <p className="text-xs text-[#64748B]">Upload {progress}%</p> : null}
            </div>
          </div>
        </Card>
        {session.data.role === "CLIENT" ? (
          <Card>
            <h2 className="text-sm font-semibold">Company logo</h2>
            <div className="mt-4 flex items-center gap-4">
              <ClientLogo name={session.data.company || session.data.name} src={session.data.companyLogo} size={72} />
              <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#163C6D] px-3.5 text-sm font-medium text-white">
                Upload logo
                <input className="sr-only" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  const form = new FormData();
                  form.set("file", file);
                  await apiUpload("/api/auth/profile/logo", form);
                  toast("Company logo updated.");
                  await queryClient.invalidateQueries({ queryKey: ["session"] });
                  await session.refetch();
                }} />
              </label>
            </div>
          </Card>
        ) : null}
        <Card>
          <h2 className="text-sm font-semibold">Personal information</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Field label="First name" required><Input value={firstName} onChange={(event) => setFirstName(event.target.value)} required /></Field>
            <Field label="Last name"><Input value={lastName} onChange={(event) => setLastName(event.target.value)} /></Field>
            <Field label="Phone number"><Input value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
            <div>
              <p className="text-[13px] font-medium text-[#0F172A]">Date of birth</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                <Select aria-label="Day" value={day} onChange={(event) => setDay(event.target.value)}>
                  <option value="">Day</option>
                  {Array.from({ length: dayCount }, (_, index) => String(index + 1).padStart(2, "0")).map((value) => <option key={value}>{value}</option>)}
                </Select>
                <Select aria-label="Month" value={month} onChange={(event) => setMonth(event.target.value)}>
                  <option value="">Month</option>
                  {MONTHS.map((label, index) => <option key={label} value={String(index + 1).padStart(2, "0")}>{label}</option>)}
                </Select>
                <Select aria-label="Year" value={year} onChange={(event) => setYear(event.target.value)}>
                  <option value="">Year</option>
                  {years.map((value) => <option key={value}>{value}</option>)}
                </Select>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">{draftDob ? formatDisplayDate(draftDob) : "Optional. Displayed as DD/MM/YYYY."}</p>
            </div>
          </div>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Account information</h2>
          <dl className="mt-4 grid gap-3 text-sm md:grid-cols-2">
            <div><dt className="text-xs uppercase text-[#64748B]">Registered email address</dt><dd>{session.data.email}</dd></div>
            <div><dt className="text-xs uppercase text-[#64748B]">Role</dt><dd>{displayRole(session.data.role)}</dd></div>
            <div><dt className="text-xs uppercase text-[#64748B]">Organization</dt><dd>{session.data.organization || "—"}</dd></div>
            <div><dt className="text-xs uppercase text-[#64748B]">Account status</dt><dd>{session.data.accountStatus || "—"}</dd></div>
          </dl>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Security</h2>
          <p className="mt-2 text-sm text-[#64748B]">Password changes require a secure email link sent to your registered address.</p>
          <Button type="button" className="mt-4" onClick={() => { setSent(false); setPasswordOpen(true); }}>Change Password</Button>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold">Authentication</h2>
          <p className="mt-2 text-sm text-[#64748B]">
            {session.data.mfaEnabled ? "Authenticator authentication is on for this account." : "Authenticator authentication is off for this account."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {session.data.mfaEnabled ? (
              <Button type="button" variant="danger" onClick={() => { setDisableError(""); setDisableOpen(true); }}>Disable authentication</Button>
            ) : (
              <Button type="button" onClick={() => { window.location.href = "/mfa/setup"; }}>Enable authentication</Button>
            )}
          </div>
        </Card>
        {error ? <p className="text-sm text-[#DC2626]">{error}</p> : null}
        <div className="flex justify-end gap-2 border-t border-[#E1DFE2] py-3">
          <Button type="button" variant="secondary" onClick={restore}>Cancel</Button>
          <Button type="submit" disabled={!dirty || saving}>{saving ? "Saving..." : "Save Changes"}</Button>
        </div>
      </form>
      <Modal open={passwordOpen} title="Change password" description="A secure password-change link will be sent to your registered email." onClose={() => setPasswordOpen(false)} size="small" footer={
        <>
          <Button type="button" variant="secondary" onClick={() => setPasswordOpen(false)}>Cancel</Button>
          <Button type="button" onClick={sendLink}>{sent ? "Link sent" : "Send Password Change Link"}</Button>
        </>
      }>
        <p className="text-sm text-[#475569]">Registered email: <strong>{session.data.maskedEmail || session.data.email}</strong></p>
        {sent ? <p className="mt-3 text-sm text-[#15803D]">Check your inbox for the password-change link. It expires in 20 minutes.</p> : null}
      </Modal>
      <Modal open={disableOpen} title="Disable authentication" description="Enter your current password and authenticator code to turn authentication off." onClose={() => setDisableOpen(false)} size="small">
        <form className="space-y-4" onSubmit={disableAuthentication}>
          {disableError ? <p className="text-sm text-[#DC2626]">{disableError}</p> : null}
          <Field label="Current password" required><PasswordInput name="password" required autoComplete="current-password" /></Field>
          <Field label="Authenticator or recovery code" required><Input name="code" required placeholder="Code" autoComplete="one-time-code" /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDisableOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Disable authentication</Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
