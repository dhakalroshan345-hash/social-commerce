
import { io } from "socket.io-client";

const options = {
	autoConnect: false,
	withCredentials: true,
	transports: ["websocket", "polling"],
	reconnection: true,
	reconnectionDelay: 1000,
	reconnectionDelayMax: 5000,
};

export const socket = import.meta.env.VITE_SOCKET_URL
	? io(import.meta.env.VITE_SOCKET_URL, options)
	: io(options);
