"use client";

import { Icon } from "@/components/ui/icon";
import Script from "next/script";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { fetchFinanceFile, XLSX_TYPE } from "@/lib/finance/files";

const ROOT = process.env.NEXT_PUBLIC_GAON_DRIVE_FOLDER_ID;
const CLIENT_ID = process.env.NEXT_PUBLIC_GAON_GOOGLE_CLIENT_ID;
const API_KEY = process.env.NEXT_PUBLIC_GAON_PICKER_API_KEY;
const APP_ID = process.env.NEXT_PUBLIC_GAON_GOOGLE_APP_ID;
const FOLDER_MIME = "application/vnd.google-apps.folder";
const API = "https://www.googleapis.com/drive/v3/files";

type Folder = { id: string; name: string; mimeType: string; parents?: string[] };
type Picker = {
  DocsView: new (view: string) => {
    setIncludeFolders(value: boolean): void;
    setSelectFolderEnabled(value: boolean): void;
    setParent(id: string): void;
  };
  ViewId: { FOLDERS: string };
  PickerBuilder: new () => {
    addView(view: InstanceType<Picker["DocsView"]>): void;
    setOAuthToken(token: string): void;
    setDeveloperKey(key: string): void;
    setAppId(id: string): void;
    setOrigin(origin: string): void;
    setCallback(callback: (result: { action: string; docs?: { id: string }[] }) => void): void;
    build(): { setVisible(value: boolean): void };
  };
};
type GoogleWindow = Window & {
  google?: {
    picker?: Picker;
    accounts?: { oauth2: { initTokenClient(options: {
      client_id: string; scope: string;
      callback(result: { access_token?: string }): void;
      error_callback(): void;
    }): { requestAccessToken(): void } } };
  };
  gapi?: { load(name: string, callback: () => void): void };
};

export function SaveToGaonDrive({ path, fileName }: { path: string; fileName: string }) {
  const [pickerReady, setPickerReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [selection, setSelection] = useState<{ folder: Folder; token: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");

  if (!ROOT || !CLIENT_ID || !API_KEY || !APP_ID) return null;
  const clientId = CLIENT_ID, apiKey = API_KEY, appId = APP_ID, root = ROOT;

  function chooseFolder() {
    const google = (window as GoogleWindow).google;
    const picker = google?.picker;
    if (!picker || !google.accounts) return;
    setError("");
    setSavedId("");
    setSelection(null);
    google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: "https://www.googleapis.com/auth/drive.file",
      error_callback: () => setError("Google Drive 연결이 취소되었거나 실패했습니다."),
      callback: ({ access_token: token }) => {
        if (!token) return setError("Google Drive 권한을 확인해 주세요.");
        const view = new picker.DocsView(picker.ViewId.FOLDERS);
        view.setIncludeFolders(true);
        view.setSelectFolderEnabled(true);
        view.setParent(root);
        const builder = new picker.PickerBuilder();
        builder.addView(view);
        builder.setOAuthToken(token);
        builder.setDeveloperKey(apiKey);
        builder.setAppId(appId);
        builder.setOrigin(window.location.origin);
        builder.setCallback(async (result) => {
          const id = result.action === "picked" ? result.docs?.[0]?.id : null;
          if (!id) return;
          try {
            const response = await fetch(`${API}/${encodeURIComponent(id)}?fields=id,name,mimeType,parents&supportsAllDrives=true`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) throw new Error("선택한 폴더에 접근할 수 없습니다.");
            const folder = await response.json() as Folder;
            if (folder.mimeType !== FOLDER_MIME || (folder.id !== root && !folder.parents?.includes(root))) {
              throw new Error("가온 보관 폴더 또는 바로 아래의 하위 폴더를 선택해 주세요.");
            }
            setSelection({ folder, token });
          } catch (err) {
            setError(err instanceof Error ? err.message : "폴더를 확인하지 못했습니다.");
          }
        });
        builder.build().setVisible(true);
      },
    }).requestAccessToken();
  }

  async function save() {
    if (!selection || busy) return;
    setBusy(true);
    setError("");
    try {
      const file = await fetchFinanceFile(path);
      const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${selection.token}`,
          "Content-Type": "application/json",
          "X-Upload-Content-Type": XLSX_TYPE,
          "X-Upload-Content-Length": String(file.byteLength),
        },
        body: JSON.stringify({ name: fileName, mimeType: XLSX_TYPE, parents: [selection.folder.id] }),
      });
      const url = response.headers.get("Location");
      if (!response.ok || !url || new URL(url).origin !== "https://www.googleapis.com") throw new Error("Drive 업로드를 시작하지 못했습니다. 폴더의 쓰기 권한을 확인해 주세요.");
      const upload = await fetch(url, { method: "PUT", headers: { "Content-Type": XLSX_TYPE }, body: file });
      if (!upload.ok) throw new Error("Drive 업로드에 실패했습니다. 저장 여부를 확인한 뒤 다시 시도해 주세요.");
      const { id } = await upload.json() as { id?: string };
      if (!id) throw new Error("Drive 저장 결과를 확인하지 못했습니다.");
      setSavedId(id);
      setSelection(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Drive 저장에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Script src="https://apis.google.com/js/api.js" onReady={() => (window as GoogleWindow).gapi?.load("picker", () => setPickerReady(true))} onError={() => setError("Drive 폴더 선택기를 불러오지 못했습니다.")} />
      <Script src="https://accounts.google.com/gsi/client" onReady={() => setAuthReady(true)} onError={() => setError("Google 인증을 불러오지 못했습니다.")} />
      <Button type="button" variant="secondary" disabled={!pickerReady || !authReady || busy} onClick={chooseFolder}>가온 Drive 폴더 선택</Button>
      {selection && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex flex-wrap items-center gap-2 text-sm">{fileName} <Icon name="arrow-right" /> {selection.folder.name}</span>
          <Button type="button" aria-busy={busy} disabled={busy} onClick={save}>{busy ? "저장 중…" : "Drive에 저장"}</Button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {savedId && <a className="text-sm underline" href={`https://drive.google.com/open?id=${encodeURIComponent(savedId)}`} target="_blank" rel="noreferrer">Drive에 저장한 파일 열기</a>}
    </div>
  );
}
