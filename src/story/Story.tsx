import { useEffect, useRef, useState } from "react";
import "./story.css";

const ACTS = [
  { title: "It starts with one brief", text: "The problem, the limits, and what you know about the people in it." },
  { title: "Every team films a different answer", text: "Ten short pitches, each with its own story, look and voice. Nobody has written code yet." },
  { title: "Weak ideas fall while they are cheap", text: "You watch, leave notes and let nine of them go. All you lose is film." },
  { title: "Then you build one", text: "The findings you starred become the prompt for the first build." },
];

export function Story() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [act, setAct] = useState<number | null>(0);
  const [isFlat, setFlat] = useState(false);

  useEffect(() => {
    let isGone = false;
    let stop = () => {};
    import("./scene")
      .then(({ playStory }) => {
        if (!isGone) stop = playStory(section.current!, canvas.current!, setAct);
      })
      .catch((error) => {
        console.error("The story can't be drawn here", error);
        setFlat(true);
      });
    return () => {
      isGone = true;
      stop();
    };
  }, []);

  return (
    <section ref={section} className={isFlat ? "story flat" : "story"} id="how" aria-label="How a hackathon runs">
      <div className="scenery">
        <canvas ref={canvas} aria-hidden="true" />
        <ol>
          {ACTS.map(({ title, text }, i) => <li key={title} data-on={act === i || undefined}><h2>{title}</h2><p>{text}</p></li>)}
        </ol>
      </div>
    </section>
  );
}
