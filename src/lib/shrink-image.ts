// 올리기 전에 브라우저에서 사진을 줄인다. 저장 공간(1GB)과 전송량(월 5GB)을 아낀다.
// 긴 변을 maxEdge로 맞추고 다시 압축한다. 더 작아지지 않거나 읽지 못하면 원본을 그대로 돌려준다.
// GIF·글꼴 등 다른 파일은 건드리지 않는다. 움직이는 WEBP는 첫 장면만 남는다.
export async function shrinkImage(file: File, maxEdge: number): Promise<File> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    // PNG는 투명할 수 있어 WEBP로 만든다. WEBP를 못 만드는 브라우저(Safari)는 PNG를 돌려주므로 blob.type을 따른다
    const type = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.88));
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type.split("/")[1].replace("jpeg", "jpg");
    return new File([blob], `${file.name.replace(/\.[^.]*$/, "")}.${ext}`, { type: blob.type });
  } catch {
    return file;
  }
}
