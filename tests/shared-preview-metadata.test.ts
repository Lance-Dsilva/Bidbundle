import { expect, it } from "vitest";
import { sharedPreviewMetadata } from "@/lib/shared-preview-metadata";
import { GET } from "@/app/share-preview.png/route";
import { writeFileSync } from "node:fs";
it("renders a real1200x630 PNG with noindex image headers",async()=>{
 const response=GET();expect(response.headers.get("content-type")).toBe("image/png");expect(response.headers.get("x-robots-tag")).toBe("noindex");
 const png=Buffer.from(await response.arrayBuffer());expect(png.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");expect(png.readUInt32BE(16)).toBe(1200);expect(png.readUInt32BE(20)).toBe(630);
 if(process.env.SHARE_PREVIEW_EVIDENCE === "1") writeFileSync("/private/tmp/bundleen-share-preview.png",png);
});
it("uses a fixed absolute public image for both social protocols, with no share tokens",()=>{
 expect(sharedPreviewMetadata.openGraph).toMatchObject({images:[{url:"https://bundleen.com/share-preview.png",width:1200,height:630}]});
 expect(sharedPreviewMetadata.twitter).toMatchObject({card:"summary_large_image",images:["https://bundleen.com/share-preview.png"]});
});
