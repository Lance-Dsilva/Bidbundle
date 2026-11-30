// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {NeighborReferralShare} from "@/components/sharing/NeighborReferralShare";
const fetcher=vi.fn();const writeText=vi.fn();
beforeEach(()=>{vi.resetAllMocks();vi.stubGlobal("fetch",fetcher);Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText}});});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("copies only the validated same-origin opaque link and exposes a selectable fallback",async()=>{
 const path=`/c/${"a".repeat(32)}/r/${"b".repeat(32)}?ref=${"c".repeat(32)}`;
 fetcher.mockResolvedValue({ok:true,json:async()=>({path})});writeText.mockRejectedValue(new Error("denied"));
 render(<NeighborReferralShare requestId="request"/>);fireEvent.click(screen.getByRole("button",{name:"Copy referral link"}));
 await vi.waitFor(()=>expect(screen.getByRole("status")).toHaveTextContent("Select and copy"));
 expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe(new URL(path,window.location.origin).href);
 expect(fetcher).toHaveBeenCalledWith("/api/hoa/requests/request/neighbor-referral",{method:"POST",credentials:"same-origin"});
});
it("rejects external URLs and shows server authorization failures",async()=>{
 fetcher.mockResolvedValueOnce({ok:true,json:async()=>({path:"https://evil.test"})}).mockResolvedValueOnce({ok:false,json:async()=>({error:"Active community required"})});
 render(<NeighborReferralShare requestId="request"/>);fireEvent.click(screen.getByRole("button"));await vi.waitFor(()=>expect(screen.getByRole("status")).toHaveTextContent("unavailable"));expect(writeText).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button"));await vi.waitFor(()=>expect(screen.getByRole("status")).toHaveTextContent("Active community required"));expect(screen.queryByRole("textbox")).toBeNull();
});
