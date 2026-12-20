import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";

import Posts from "../../components/common/Posts";
import ProfileHeaderSkeleton from "../../components/skeletons/ProfileHeaderSkeleton";
import EditProfileModal from "./EditProfileModal";


import { FaArrowLeft } from "react-icons/fa6";
import { IoCalendarOutline } from "react-icons/io5";
import { FaLink } from "react-icons/fa";
import { MdEdit } from "react-icons/md";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { formatMemberSinceDate } from "../../utils/date";
import { apiRequest } from "../../utils/api";

import useFollow from "../../hooks/useFollow";
import useUpdateUserProfile from "../../hooks/useUpdateUserProfile";

const getSafeExternalUrl = (value) => {
	if (!value) return null;
	const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
	try {
		const url = new URL(candidate);
		return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
	} catch {
		return null;
	}
};

const ProfilePage = () => {
	const [coverImg, setCoverImg] = useState(null);
	const [profileImg, setProfileImg] = useState(null);
	const [feedType, setFeedType] = useState("posts");

	const coverImgRef = useRef(null);
	const profileImgRef = useRef(null);

	const { username } = useParams();

	const { follow, isPending } = useFollow();
	const { data: authUser } = useQuery({ queryKey: ["authUser"] });

	const {
		data: user,
		isLoading,
	} = useQuery({
		queryKey: ["userProfile", username],
		queryFn: async () => {
			try {
				const res = await fetch(`/api/users/profile/${username}`);
				const data = await res.json();
				if (!res.ok) {
					throw new Error(data.error || "Something went wrong");
				}
				return data;
			} catch (error) {
				throw new Error(error);
			}
		},
	});

	const {
		data: profileStore,
		isLoading: storeLoading,
		isError: storeFailed,
		error: storeError,
		refetch: retryStore,
	} = useQuery({
		queryKey: ["profileStore", username],
		queryFn: () =>
			apiRequest(`/api/stores/owner/${encodeURIComponent(username)}`),
		enabled: Boolean(user),
		staleTime: 60000,
	});

	const { isUpdatingProfile, updateProfile } = useUpdateUserProfile();

	const isMyProfile = authUser?._id === user?._id;
	const memberSinceDate = formatMemberSinceDate(user?.createdAt);
	const amIFollowing = authUser?.following.includes(user?._id);
	const profileLink = getSafeExternalUrl(user?.link);

	const handleImgChange = (e, state) => {
		const file = e.target.files[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = () => {
				state === "coverImg" && setCoverImg(reader.result);
				state === "profileImg" && setProfileImg(reader.result);
			};
			reader.readAsDataURL(file);
		}
	};

	return (
		<>
			<div className='flex-[4_4_0] border-r border-slate-700 min-h-screen bg-gradient-to-br from-slate-950 via-gray-900 to-indigo-950 text-white'>
				{/* HEADER */}
				{isLoading && <ProfileHeaderSkeleton />}
				{!isLoading && !user && <p className='mt-4 text-center text-lg'>User not found</p>}
				<div className='flex flex-col'>
					{!isLoading && user && (
						<>
							<div className='flex gap-10 px-4 py-2 items-center'>
								<Link to='/'>
									<FaArrowLeft className='w-4 h-4' />
								</Link>
								<div className='flex flex-col'>
									<p className='font-bold text-lg'>{user?.fullName}</p>
								</div>
							</div>
							{/* COVER IMG */}
							<div className='relative group/cover'>
								<img
									src={coverImg || user?.coverImg || "/cover.png"}
									className='h-52 w-full object-cover'
									alt='cover image'
								/>
								{isMyProfile && (
									<div
										className='absolute top-2 right-2 rounded-full p-2 bg-gray-800 bg-opacity-75 cursor-pointer opacity-0 group-hover/cover:opacity-100 transition duration-200'
										onClick={() => coverImgRef.current.click()}
									>
										<MdEdit className='w-5 h-5 text-white' />
									</div>
								)}

								<input
									type='file'
									hidden
									accept='image/*'
									ref={coverImgRef}
									onChange={(e) => handleImgChange(e, "coverImg")}
								/>
								<input
									type='file'
									hidden
									accept='image/*'
									ref={profileImgRef}
									onChange={(e) => handleImgChange(e, "profileImg")}
								/>
								{/* USER AVATAR */}
								<div className='avatar absolute -bottom-16 left-4'>
									<div className='w-32 rounded-full relative group/avatar'>
										<img src={profileImg || user?.profileImg || "/avatar-placeholder.png"} />
										<div className='absolute top-5 right-3 p-1 bg-primary rounded-full group-hover/avatar:opacity-100 opacity-0 cursor-pointer'>
											{isMyProfile && (
												<MdEdit
													className='w-4 h-4 text-white'
													onClick={() => profileImgRef.current.click()}
												/>
											)}
										</div>
									</div>
								</div>
							</div>
							<div className='flex justify-end px-4 mt-5'>
								{isMyProfile && <EditProfileModal authUser={authUser} />}
								{!isMyProfile && (
									<button
										type='button'
										disabled={isPending}
										className='rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-100 transition hover:border-cyan-200/50 hover:bg-cyan-200/10 disabled:cursor-wait disabled:opacity-60'
										onClick={() => follow(user?._id)}
									>
										{isPending ? "Updating..." : amIFollowing ? "Following" : "Follow"}
									</button>
								)}
								{(coverImg || profileImg) && (
									<button
										className='btn btn-primary rounded-full btn-sm text-white px-4 ml-2'
										onClick={async () => {
											await updateProfile({ coverImg, profileImg });
											setProfileImg(null);
											setCoverImg(null);
										}}
									>
										{isUpdatingProfile ? "Updating..." : "Update"}
									</button>
								)}
							</div>

							<div className='flex flex-col gap-4 mt-14 px-4'>
								<div className='flex flex-col'>
									<span className='font-bold text-lg'>{user?.fullName}</span>
									<span className='text-sm text-slate-500'>@{user?.username}</span>
									<span className='text-sm my-1'>{user?.bio}</span>
								</div>

								<div className='flex gap-2 flex-wrap'>
									{profileLink && (
										<div className='flex gap-1 items-center '>
											<>
												<FaLink className='w-3 h-3 text-slate-500' />
												<a
													href={profileLink}
													target='_blank'
													rel='noreferrer'
													className='text-sm text-cyan-200 hover:underline'
												>
													{user?.link}
												</a>
											</>
										</div>
									)}
									<div className='flex gap-2 items-center'>
										<IoCalendarOutline className='w-4 h-4 text-slate-500' />
										<span className='text-sm text-slate-500'>{memberSinceDate}</span>
									</div>
								</div>
								<div className='flex gap-2'>
									<div className='flex gap-1 items-center'>
										<span className='font-bold text-xs'>{user?.following.length}</span>
										<span className='text-slate-500 text-xs'>Following</span>
									</div>
									<div className='flex gap-1 items-center'>
										<span className='font-bold text-xs'>{user?.followers.length}</span>
										<span className='text-slate-500 text-xs'>Followers</span>
									</div>
								</div>
								{storeLoading && (
									<div className="h-20 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
								)}
								{profileStore && (
									<Link
										to={`/store/${encodeURIComponent(profileStore.slug)}`}
										className="group flex items-center gap-4 rounded-2xl border border-cyan-300/20 bg-gradient-to-r from-cyan-300/[0.1] to-violet-300/[0.06] p-4 transition hover:border-cyan-200/50"
										aria-label={`Visit ${profileStore.name} shop`}
									>
										<div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan-200/10 text-cyan-200">
											<ShoppingBag size={20} />
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-200">
												Creator shop
											</p>
											<p className="mt-1 truncate font-semibold text-white">{profileStore.name}</p>
											<p className="mt-1 line-clamp-1 text-xs text-slate-400">
												{profileStore.description || "Explore this creator’s collection"}
											</p>
										</div>
										<ArrowUpRight size={19} className="shrink-0 text-cyan-200 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
									</Link>
								)}
								{storeFailed && (
									<div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-xs text-rose-100">
										<span>{storeError.message}</span>
										<button type="button" onClick={() => retryStore()} className="shrink-0 font-semibold underline">
											Retry
										</button>
									</div>
								)}
								{isMyProfile && !storeLoading && !storeFailed && !profileStore && (
									<Link
										to="/marketplace"
										className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-300/30 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-200/10"
									>
										<ShoppingBag size={14} />
										Open your creator shop
									</Link>
								)}
							</div>
							<div className='mt-4 flex w-full border-b border-white/10' role='tablist' aria-label='Profile content'>
								{[
									{ id: "posts", label: "Posts" },
									{ id: "likes", label: "Likes" },
								].map(({ id, label }) => (
									<button
										key={id}
										type='button'
										role='tab'
										aria-selected={feedType === id}
										onClick={() => setFeedType(id)}
										className={`relative flex flex-1 justify-center px-4 py-3 text-sm font-semibold transition ${
											feedType === id ? "text-white" : "text-slate-400 hover:text-slate-200"
										}`}
									>
										{label}
										{feedType === id && <span className='absolute inset-x-1/3 bottom-0 h-0.5 rounded-full bg-cyan-200' />}
									</button>
								))}
							</div>
						</>
					)}

					<Posts feedType={feedType} username={username} userId={user?._id} />
				</div>
			</div>
		</>
	);
};
export default ProfilePage;
