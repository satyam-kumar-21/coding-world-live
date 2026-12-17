declare module "player.js" {
  export type PlayerEvent =
    | "ready"
    | "play"
    | "pause"
    | "ended"
    | "timeupdate"
    | "progress"
    | "seeked"
    | "error"
    | "playbackratechange";

  export type TimeUpdate = {
    seconds: number;
    duration: number;
  };

  export class Player {
    constructor(iframe: HTMLIFrameElement | string);

    on(event: "ready", callback: () => void): void;
    on(event: "timeupdate", callback: (time: TimeUpdate) => void): void;
    on(event: "play" | "pause" | "ended", callback: () => void): void;
    off(event: PlayerEvent, callback?: (...args: never[]) => void): void;
  }

  const playerjs: {
    Player: typeof Player;
    addEvent(
      target: EventTarget,
      type: string,
      handler: EventListener,
    ): void;
  };

  export default playerjs;
}
