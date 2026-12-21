import React from "react";
import { Minus, Square, X, MapPin, Globe } from "lucide-react";
export function Title({
  name,
  icon,
  min,
  max,
  close,
}: {
  name: string;
  icon: React.ReactNode;
  min?: () => void;
  max?: () => void;
  close: () => void;
}) {
  return (
    <header>
      {icon}
      <span>{name}</span>
      <aside>
        {min && (
          <button title="Minimize" onClick={min}>
            <Minus />
          </button>
        )}
        {max && (
          <button title="Maximize or restore" onClick={max}>
            <Square />
          </button>
        )}
        <button title="Close" onClick={close}>
          <X />
        </button>
      </aside>
    </header>
  );
}
export function MapWindow({
  front,
  open,
  close,
}: {
  front: boolean;
  open: () => void;
  close: () => void;
}) {
  return (
    <section className={"glass map " + (front ? "front" : "")}>
      <Title icon={<Globe color="#136fa7" />} name="World Map" close={close} />
      <div className="address">
        <MapPin color="#cb362a" /> PopOff! Studio
      </div>
      <button
        className="city"
        onClick={open}
        title={front ? "Return to studio" : "View map"}
      />
    </section>
  );
}
