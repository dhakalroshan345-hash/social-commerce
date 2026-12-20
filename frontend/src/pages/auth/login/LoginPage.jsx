
import { useState } from "react";
import { Link } from "react-router-dom";

import { MdOutlineMail, MdPassword } from "react-icons/md";

import { useMutation, useQueryClient } from "@tanstack/react-query";

const LoginPage = () => {
    const [formData, setFormData] = useState({
        username: "",
        password: "",
    });

    const queryClient = useQueryClient();

    const {
        mutate: loginMutation,
        isPending,
        isError,
        error,
    } = useMutation({
        mutationFn: async ({ username, password }) => {
            try {
                const res = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ username, password }),
                });

                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data.error || "Something went wrong");
                }
            } catch (error) {
                throw new Error(error);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["authUser"] });
        },
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        loginMutation(formData);
    };

    const handleInputChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    return (
        <div className="min-h-screen w-full bg-[#090D16] flex items-center justify-center px-5 py-10 relative overflow-hidden">

            {/* Background decoration */}
            <div className="absolute -top-40 -left-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl"></div>

            <div className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-center lg:justify-between gap-16">

                {/* Left branding section */}
                <div className="hidden lg:flex flex-1 flex-col items-center justify-center text-center">

                    <div className="grid h-28 w-28 place-items-center rounded-[2.2rem] bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500 text-6xl font-black text-slate-950 shadow-2xl shadow-cyan-500/20">
                        M
                    </div>

                    <h1 className="text-5xl font-black text-white mt-10 tracking-tight">
                        Discover.
                        <span className="block text-sky-400 mt-2">
                            Connect. Shop.
                        </span>
                    </h1>

                    <p className="text-gray-400 mt-5 text-lg max-w-md leading-relaxed">
                        Find products, follow creators, explore stores,
                        and shop from a community you enjoy.
                    </p>

                    <div className="mt-10 flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-sky-400"></div>
                        <p className="text-gray-500 text-sm tracking-widest uppercase">
                            MingleCart community
                        </p>
                    </div>
                </div>

                {/* Login section */}
                <div className="w-full max-w-md">

                    <div className="bg-white/[0.04] border border-white/10 backdrop-blur-xl rounded-3xl p-7 sm:p-10 shadow-2xl shadow-black/30">

                        {/* Mobile logo */}
                        <div className="lg:hidden flex justify-center mb-8">
                            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500 text-2xl font-black text-slate-950">
                                M
                            </div>
                        </div>

                        <div className="mb-8">
                            <span className="inline-block text-sky-400 text-xs font-bold tracking-[0.25em] uppercase mb-3">
                                Welcome back
                            </span>

                            <h1 className="text-4xl font-extrabold text-white tracking-tight">
                                Let&apos;s go.
                            </h1>

                            <p className="text-gray-400 mt-3 text-sm">
                                Sign in to continue your journey.
                            </p>
                        </div>

                        <form
                            className="flex flex-col gap-5"
                            onSubmit={handleSubmit}
                        >

                            {/* Username */}
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-gray-200">
                                    Username
                                </label>

                                <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 h-14 focus-within:border-sky-400 focus-within:bg-white/[0.08] transition-all duration-300">
                                    <MdOutlineMail className="text-xl text-gray-400" />

                                    <input
                                        type="text"
                                        className="grow bg-transparent outline-none text-white placeholder:text-gray-500"
                                        placeholder="Enter your username"
                                        name="username"
                                        onChange={handleInputChange}
                                        value={formData.username}
                                    />
                                </label>
                            </div>

                            {/* Password */}
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-semibold text-gray-200">
                                    Password
                                </label>

                                <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 h-14 focus-within:border-sky-400 focus-within:bg-white/[0.08] transition-all duration-300">
                                    <MdPassword className="text-xl text-gray-400" />

                                    <input
                                        type="password"
                                        className="grow bg-transparent outline-none text-white placeholder:text-gray-500"
                                        placeholder="Enter your password"
                                        name="password"
                                        onChange={handleInputChange}
                                        value={formData.password}
                                    />
                                </label>
                            </div>

                            {/* Error */}
                            {isError && (
                                <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                                    {error.message}
                                </p>
                            )}

                            {/* Login button */}
                            <button
                                type="submit"
                                disabled={isPending}
                                className="h-14 mt-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-base shadow-lg shadow-sky-500/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {isPending ? "Signing in..." : "Login →"}
                            </button>
                        </form>

                        {/* Signup */}
                        <div className="mt-8 pt-6 border-t border-white/10 text-center">

                            <p className="text-gray-400 text-sm">
                                Don&apos;t have an account?
                            </p>

                            <Link
                                to="/signup"
                                className="mt-4 flex h-12 w-full items-center justify-center rounded-xl border border-sky-400/40 text-sky-400 font-semibold transition-all duration-300 hover:border-sky-400 hover:bg-sky-400/10"
                            >
                                Create an account
                            </Link>

                            <div className="mt-5">
                                <p className="text-gray-500 text-xs">
                                    Just looking around?
                                </p>
                                <Link
                                    to="/marketplace"
                                    className="mt-2 inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-200/10 hover:text-cyan-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
                                >
                                    Browse the marketplace as a guest
                                </Link>
                                <p className="mt-1 text-xs text-gray-500">
                                    Sign in when you&apos;re ready to shop.
                                </p>
                            </div>
                        </div>
                    </div>

                    <p className="text-center text-gray-600 text-xs mt-7 tracking-widest">
                        CONNECT WITH YOUR WORLD · 𝕏
                    </p>

                </div>
            </div>
        </div>
    );
};

export default LoginPage;
