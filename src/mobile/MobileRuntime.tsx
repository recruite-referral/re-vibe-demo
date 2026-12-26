import { useEffect, type PropsWithChildren } from "react";
import { MobileDeviceProvider, useMobileDevice } from "./Device";
import { KeyboardDock, KeyboardProvider, useKeyboard } from "./Keyboard";
import { PhoneFrame } from "./PhoneFrame";
import { HomeIndicator, StatusBar } from "./components";

export function MobileRuntime({ children }: PropsWithChildren) {
  return (
    <MobileDeviceProvider>
      <Screen>{children}</Screen>
    </MobileDeviceProvider>
  );
}

function Screen({ children }: PropsWithChildren) {
  const { handset } = useMobileDevice();
  return (
    <PhoneFrame>
      <KeyboardProvider>
        {!handset && <KeyboardPreview />}
        {!handset && <StatusBar />}
        <MobileAppViewport>{children}</MobileAppViewport>
        {!handset && <HomeIndicator />}
        {!handset && <KeyboardDock />}
      </KeyboardProvider>
    </PhoneFrame>
  );
}

function MobileAppViewport({ children }: PropsWithChildren) {
  const { device } = useMobileDevice();
  const keyboard = useKeyboard();

  return (
    <div
      className="mobile-app-viewport"
      data-keyboard-visible={keyboard.visible ? "true" : "false"}
      data-platform={device.platform}
      data-testid="mobile-app-viewport"
    >
      {children}
    </div>
  );
}

function KeyboardPreview() {
  const keyboard = useKeyboard();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("keyboard") === "1") {
      keyboard.show();
    }
  }, [keyboard]);

  return null;
}
