import { createContext, useContext } from "react";

// Pages call `const { notify } = useToast(); notify("Saved");`
// notify(message, tone?) where tone is "success" | "warn" | "reminder".
export const ToastContext = createContext({ notify: () => {} });
export const useToast = () => useContext(ToastContext);
