
import { Link } from "react-router-dom";
import { useState } from "react";

import { MdOutlineMail } from "react-icons/md";
import { FaUser } from "react-icons/fa";
import { MdPassword } from "react-icons/md";
import { MdDriveFileRenameOutline } from "react-icons/md";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

const SignUpPage = () => {

    // Stores all signup form input values
    const [formData, setFormData] = useState({
        email: "",
        username: "",
        fullName: "",
        password: "",
    });

    const queryClient = useQueryClient();

    // Handles account creation using React Query
    const { mutate, isError, isPending, error } = useMutation({
        mutationFn: async ({ email, username, fullName, password }) => {
            try {
                const res = await fetch("/api/auth/signup", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        email,
                        username,
                        fullName,
                        password,
                    }),
                });

                const data = await res.json();

                if (!res.ok)
                    throw new Error(data.error || "Failed to create account");

                console.log(data);
                return data;

            } catch (error) {
                console.error(error);
                throw error;
            }
        },

        // Runs after successful account creation
        onSuccess: () => {
            toast.success("Account created successfully");

            queryClient.invalidateQueries({
                queryKey: ["authUser"],
            });
        },
    });

    // Prevents page reload and submits signup data
    const handleSubmit = (e) => {
        e.preventDefault();
        mutate(formData);
    };

    // Updates the correct form field whenever the user types
    const handleInputChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    return (

        // Main page background with decorative gradient effects
        <div className="min-h-screen w-full bg-[#090D16] flex items-center justify-center px-5 py-10 relative overflow-hidden">

            {/* Decorative blue glowing background */}
            <div className="absolute -top-40 -left-40 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl"></div>

            <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl"></div>


            {/* Main content container */}
            <div className="relative z-10 w-full max-w-6xl mx-auto flex items-center justify-center lg:justify-between gap-16">


                {/* LEFT SIDE: Branding section (hidden on mobile) */}
                <div className="hidden lg:flex flex-1 flex-col items-center justify-center text-center">

                    <div className="grid h-28 w-28 place-items-center rounded-[2.2rem] bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500 text-6xl font-black text-slate-950 shadow-2xl shadow-cyan-500/20">
                        M
                    </div>

                    {/* Main heading */}
                    <h1 className="text-5xl font-black text-white mt-10 tracking-tight">
                        Join
                        <span className="block text-sky-400 mt-2">
                            MingleCart.
                        </span>
                    </h1>

                    {/* Supporting description */}
                    <p className="text-gray-400 mt-5 text-lg max-w-md leading-relaxed">
                        Discover creators, share your taste,
                        and shop across one connected marketplace.
                    </p>

                    {/* Small decorative tagline */}
                    <div className="mt-10 flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-sky-400"></div>

                        <p className="text-gray-500 text-sm tracking-widest uppercase">
                            Discover. Connect. Shop.
                        </p>
                    </div>

                </div>


                {/* RIGHT SIDE: Signup form */}
                <div className="w-full max-w-md">

                    {/* Glass-effect signup card */}
                    <div className="bg-white/[0.04] border border-white/10 backdrop-blur-xl rounded-3xl p-7 sm:p-10 shadow-2xl shadow-black/30">


                        {/* Mobile logo (visible only on small screens) */}
                        <div className="lg:hidden flex justify-center mb-7">
                            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500 text-2xl font-black text-slate-950">
                                M
                            </div>
                        </div>


                        {/* Form heading */}
                        <div className="mb-8">

                            <span className="inline-block text-sky-400 text-xs font-bold tracking-[0.25em] uppercase mb-3">
                                Join the community
                            </span>

                            <h1 className="text-4xl font-extrabold text-white tracking-tight">
                                Create account.
                            </h1>

                            <p className="text-gray-400 mt-3 text-sm">
                                Create your account and start connecting.
                            </p>

                        </div>


                        {/* Signup form */}
                        <form
                            className="flex flex-col gap-5"
                            onSubmit={handleSubmit}
                        >


                            {/* EMAIL INPUT */}
                            <div className="flex flex-col gap-2">

                                <label className="text-sm font-semibold text-gray-200">
                                    Email address
                                </label>

                                <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 h-14 focus-within:border-sky-400 focus-within:bg-white/[0.08] transition-all duration-300">

                                    <MdOutlineMail className="text-xl text-gray-400" />

                                    <input
                                        type="email"
                                        className="grow bg-transparent outline-none text-white placeholder:text-gray-500"
                                        placeholder="Enter your email"
                                        name="email"
                                        onChange={handleInputChange}
                                        value={formData.email}
                                    />

                                </label>

                            </div>


                            {/* USERNAME AND FULL NAME INPUTS */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">


                                {/* USERNAME INPUT */}
                                <div className="flex flex-col gap-2">

                                    <label className="text-sm font-semibold text-gray-200">
                                        Username
                                    </label>

                                    <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-3 h-14 focus-within:border-sky-400 focus-within:bg-white/[0.08] transition-all duration-300">

                                        <FaUser className="text-gray-400 shrink-0" />

                                        <input
                                            type="text"
                                            className="w-full min-w-0 bg-transparent outline-none text-white placeholder:text-gray-500"
                                            placeholder="Username"
                                            name="username"
                                            onChange={handleInputChange}
                                            value={formData.username}
                                        />

                                    </label>

                                </div>


                                {/* FULL NAME INPUT */}
                                <div className="flex flex-col gap-2">

                                    <label className="text-sm font-semibold text-gray-200">
                                        Full name
                                    </label>

                                    <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-3 h-14 focus-within:border-sky-400 focus-within:bg-white/[0.08] transition-all duration-300">

                                        <MdDriveFileRenameOutline className="text-xl text-gray-400 shrink-0" />

                                        <input
                                            type="text"
                                            className="w-full min-w-0 bg-transparent outline-none text-white placeholder:text-gray-500"
                                            placeholder="Full name"
                                            name="fullName"
                                            onChange={handleInputChange}
                                            value={formData.fullName}
                                        />

                                    </label>

                                </div>

                            </div>


                            {/* PASSWORD INPUT */}
                            <div className="flex flex-col gap-2">

                                <label className="text-sm font-semibold text-gray-200">
                                    Password
                                </label>

                                <label className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl px-4 h-14 focus-within:border-sky-400 focus-within:bg-white/[0.08] transition-all duration-300">

                                    <MdPassword className="text-xl text-gray-400" />

                                    <input
                                        type="password"
                                        className="grow bg-transparent outline-none text-white placeholder:text-gray-500"
                                        placeholder="Create a password"
                                        name="password"
                                        onChange={handleInputChange}
                                        value={formData.password}
                                    />

                                </label>

                            </div>


                            {/* ERROR MESSAGE */}
                            {isError && (
                                <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                                    {error.message}
                                </p>
                            )}


                            {/* SIGNUP BUTTON */}
                            <button
                                type="submit"
                                disabled={isPending}
                                className="h-14 mt-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-base shadow-lg shadow-sky-500/20 transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                            >

                                {isPending ? "Creating account..." : "Create account →"}

                            </button>

                        </form>


                        {/* SIGN IN SECTION */}
                        <div className="mt-8 pt-6 border-t border-white/10 text-center">

                            <p className="text-gray-400 text-sm">
                                Already have an account?
                            </p>

                            <Link
                                to="/login"
                                className="block mt-4"
                            >

                                <button className="w-full h-12 rounded-xl border border-sky-400/40 text-sky-400 font-semibold hover:bg-sky-400/10 hover:border-sky-400 transition-all duration-300">
                                    Sign in to your account
                                </button>

                            </Link>

                        </div>

                    </div>


                    {/* Footer text */}
                    <p className="text-center text-gray-600 text-xs mt-7 tracking-widest">
                        CONNECT WITH YOUR WORLD · 𝕏
                    </p>

                </div>

            </div>

        </div>
    );
};

export default SignUpPage;
