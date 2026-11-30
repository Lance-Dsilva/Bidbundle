// @vitest-environment jsdom
import {afterEach,expect,it,vi} from "vitest";
import {render,cleanup} from "@testing-library/react";
import {InvitationOpenObservation} from "@/components/analytics/InvitationOpenObservation";
import {RequestViewObservation} from "@/components/analytics/RequestViewObservation";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it("observes only quarter-visible cards once and disconnects on cleanup",()=>{
 let callback:IntersectionObserverCallback=()=>{};
 const disconnect=vi.fn(),observe=vi.fn(),fetch=vi.fn().mockResolvedValue({ok:true});
 vi.stubGlobal("fetch",fetch);
 vi.stubGlobal("IntersectionObserver",class{constructor(cb:IntersectionObserverCallback){callback=cb;}observe=observe;disconnect=disconnect;});
 const view=render(<article><RequestViewObservation requestId="request"/></article>);
 const notify=(isIntersecting:boolean,intersectionRatio:number)=>callback([{isIntersecting,intersectionRatio} as IntersectionObserverEntry],{} as IntersectionObserver);
 notify(false,0);notify(true,0.01);expect(fetch).not.toHaveBeenCalled();
 notify(true,0.25);notify(true,1);expect(fetch).toHaveBeenCalledTimes(1);expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({requestId:"request"});
 view.unmount();expect(disconnect).toHaveBeenCalledTimes(2);expect(observe).toHaveBeenCalledTimes(1);
});
it("fails closed when intersection observation is unavailable",()=>{vi.stubGlobal("IntersectionObserver",undefined);expect(()=>render(<article><RequestViewObservation requestId="request"/></article>)).not.toThrow();});

it("invitation observation waits for visible document and sends once",()=>{
 const fetch=vi.fn().mockResolvedValue({ok:true});vi.stubGlobal("fetch",fetch);
 const visibility=vi.spyOn(document,"visibilityState","get").mockReturnValue("hidden");
 const view=render(<InvitationOpenObservation invitationId="invite"/>);expect(fetch).not.toHaveBeenCalled();
 visibility.mockReturnValue("visible");document.dispatchEvent(new Event("visibilitychange"));document.dispatchEvent(new Event("visibilitychange"));expect(fetch).toHaveBeenCalledTimes(1);view.unmount();visibility.mockRestore();
});
