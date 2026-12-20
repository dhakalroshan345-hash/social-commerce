import { useContext } from "react";
import { SocketContext } from "./SocketContextValue";

export const useSocketContext = () => {
	const context = useContext(SocketContext);
	if (!context) {
		throw new Error("useSocketContext must be used inside SocketContextProvider");
	}
	return context;
};
