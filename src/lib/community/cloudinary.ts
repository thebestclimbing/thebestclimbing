import crypto from "crypto";

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!;

/** 서버 전용. 올린 사진 파일을 지운다. 실패해도 글 삭제는 이미 끝났으므로 넘어간다. */
export async function deletePhotos(publicIds: string[]): Promise<void> {
  await Promise.allSettled(publicIds.map((id) => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = crypto.createHash("sha1").update(`public_id=${id}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET!}`).digest("hex");
    const body = new FormData();
    body.append("public_id", id);
    body.append("timestamp", timestamp);
    body.append("api_key", process.env.CLOUDINARY_API_KEY!);
    body.append("signature", signature);
    return fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/destroy`, { method: "POST", body });
  }));
}
