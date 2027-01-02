type UploadResult = { error: string; full?: boolean } | undefined;

export async function uploadPdfs(
  files: File[],
  maxBytes: number,
  available: number,
  upload: (file: File, index: number, total: number) => Promise<UploadResult>,
) {
  const valid: File[] = [];
  const skipped: string[] = [];
  for (const file of files) {
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== "application/pdf")) {
      skipped.push(`${file.name} — Không phải PDF`);
    } else if (!file.size) {
      skipped.push(`${file.name} — Tệp trống`);
    } else if (file.size > maxBytes) {
      skipped.push(`${file.name} — Vượt ${maxBytes / 1048576} MB`);
    } else {
      valid.push(file);
    }
  }

  let uploaded = 0;
  for (const [index, file] of valid.entries()) {
    if (uploaded >= available) {
      skipped.push(`${file.name} — Space đã đầy`);
      continue;
    }
    const total = Math.min(valid.length, index + available - uploaded);
    const failure = await upload(file, index + 1, total);
    if (failure) {
      skipped.push(`${file.name} — ${failure.error}`);
      if (failure.full) available = 0;
    } else {
      uploaded++;
    }
  }
  return { uploaded, skipped };
}
