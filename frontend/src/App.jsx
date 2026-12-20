
import { Navigate, Route, Routes } from "react-router-dom";

import HomePage from "./pages/home/HomePage";
import LoginPage from "./pages/auth/login/LoginPage";
import SignUpPage from "./pages/auth/signup/SignUpPage";
import NotificationPage from "./pages/notification/NotificationPage";
import ProfilePage from "./pages/profile/ProfilePage";
import MessagesPage from "./pages/MessagesPage";
import MessagesList from "./pages/MessagesList";
import AIChatPage from "./pages/AIChatPage";
import MarketplacePage from "./pages/marketplace/MarketplacePage";
import CheckoutPage from "./pages/marketplace/CheckoutPage";
import OrderHistoryPage from "./pages/orders/OrderHistoryPage";
import OrderAssistantPage from "./pages/orders/OrderAssistantPage";
import SellerOrdersPage from "./pages/orders/SellerOrdersPage";
import SellerAssistantPage from "./pages/orders/SellerAssistantPage";
import GlobalShoppingAssistant from "./components/marketplace/GlobalShoppingAssistant";

import Sidebar from "./components/common/Sidebar";
import RightPanel from "./components/common/RightPanel";

import { Toaster } from "react-hot-toast";
import { useQuery } from "@tanstack/react-query";

import LoadingSpinner from "./components/common/LoadingSpinner";
import { SocketContextProvider } from "./context/SocketContext";

function App() {

    const {
        data: authUser,
        isLoading,
        isError,
        error,
        refetch,
    } = useQuery({
        queryKey: ["authUser"],

        queryFn: async () => {
            const res = await fetch("/api/auth/me", {
                credentials: "include",
            });
            const data = await res.json();

            if (res.status === 401) return null;
            if (!res.ok) throw new Error(data.error || "Could not verify session");
            return data;
        },

        retry: false,
    });

    if (isError) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-white">
                <p role="alert" className="text-slate-300">{error.message}</p>
                <button
                    type="button"
                    onClick={() => refetch()}
                    className="rounded-full bg-cyan-200 px-5 py-2 text-sm font-semibold text-slate-950"
                >
                    Retry
                </button>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="h-screen flex justify-center items-center">
                <LoadingSpinner size="lg" />
            </div>
        );
    }

    return (

        <SocketContextProvider authUser={authUser}>

            <div className="mx-auto flex min-h-screen max-w-7xl bg-[#080d18] text-slate-100 shadow-2xl shadow-black/30">

                {/* SIDEBAR */}
                {authUser && <Sidebar />}

                {/* MAIN ROUTES */}
                <Routes>

                    {/* HOME */}
                    <Route
                        path="/"
                        element={
                            authUser
                                ? <HomePage />
                                : <Navigate to="/login" />
                        }
                    />

                    {/* LOGIN */}
                    <Route
                        path="/login"
                        element={
                            !authUser
                                ? <LoginPage />
                                : <Navigate to="/" />
                        }
                    />

                    {/* SIGNUP */}
                    <Route
                        path="/signup"
                        element={
                            !authUser
                                ? <SignUpPage />
                                : <Navigate to="/" />
                        }
                    />

                    <Route
                        path="/marketplace"
                        element={<MarketplacePage authUser={authUser} />}
                    />
                    <Route
                        path="/store/:slug"
                        element={<MarketplacePage authUser={authUser} />}
                    />
                    <Route
                        path="/checkout"
                        element={authUser ? <CheckoutPage /> : <Navigate to="/login" />}
                    />
                    <Route
                        path="/orders"
                        element={authUser ? <OrderHistoryPage /> : <Navigate to="/login" />}
                    />
                    <Route
                        path="/orders/assistant"
                        element={authUser ? <OrderAssistantPage /> : <Navigate to="/login" />}
                    />
                    <Route
                        path="/seller/orders"
                        element={authUser ? <SellerOrdersPage /> : <Navigate to="/login" />}
                    />
                    <Route
                        path="/seller/assistant"
                        element={authUser ? <SellerAssistantPage /> : <Navigate to="/login" />}
                    />

                    {/* NOTIFICATIONS */}
                    <Route
                        path="/notifications"
                        element={
                            authUser
                                ? <NotificationPage />
                                : <Navigate to="/login" />
                        }
                    />

                    {/* PROFILE */}
                    <Route
                        path="/profile/:username"
                        element={
                            authUser
                                ? <ProfilePage />
                                : <Navigate to="/login" />
                        }
                    />

                    {/* MESSENGER INBOX */}
                    <Route
                        path="/messages"
                        element={
                            authUser
                                ? <MessagesList authUser={authUser} />
                                : <Navigate to="/login" />
                        }
                    />

                    <Route
                        path="/messages/assistant"
                        element={
                            authUser
                                ? <AIChatPage />
                                : <Navigate to="/login" />
                        }
                    />

                    {/* INDIVIDUAL CHAT */}
                    <Route
                        path="/messages/:userId"
                        element={
                            authUser
                                ? <MessagesPage authUser={authUser} />
                                : <Navigate to="/login" />
                        }
                    />

                    <Route
                        path="*"
                        element={
                            authUser ? (
                                <main className="flex min-h-screen flex-1 flex-col items-center justify-center px-6 text-center">
                                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan-200">404</p>
                                    <h1 className="mt-3 text-3xl font-semibold text-white">This page is not on MingleCart</h1>
                                    <p className="mt-3 max-w-md text-sm text-slate-400">
                                        The link may be broken or the page may have moved.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => window.history.back()}
                                        className="mt-6 rounded-full border border-cyan-200/30 bg-cyan-200 px-5 py-2.5 text-sm font-semibold text-slate-950"
                                    >
                                        Go back
                                    </button>
                                </main>
                            ) : <Navigate to="/login" />
                        }
                    />

                </Routes>

                {/* RIGHT PANEL */}
                {authUser && <RightPanel />}

                {authUser && <GlobalShoppingAssistant authUser={authUser} />}

                <Toaster position="top-right" />

            </div>

        </SocketContextProvider>

    );
}

export default App;
