import { MdHomeFilled } from "react-icons/md";
import { IoNotifications } from "react-icons/io5";
import { FaUser } from "react-icons/fa";
import { Bot, ClipboardList, MessageCircle, ShoppingBag, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { BiLogOut } from "react-icons/bi";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useSocketContext } from "../../context/useSocketContext";

const Sidebar = () => {
	const queryClient = useQueryClient();
	const { onlineUsers } = useSocketContext();
	const { mutate: logout } = useMutation({
		mutationFn: async () => {
			try {
				const res = await fetch("/api/auth/logout", {
					method: "POST",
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
		onError: () => {
			toast.error("Logout failed");
		},
	});
	const { data: authUser } = useQuery({ queryKey: ["authUser"] });
	const {
		data: followingUsers = [],
		isLoading: followingLoading,
		isError: followingFailed,
	} = useQuery({
		queryKey: ["followingUsers", authUser?._id],
		enabled: Boolean(authUser?._id),
		queryFn: async () => {
			const response = await fetch("/api/users/following", {
				credentials: "include",
			});
			const data = await response.json();
			if (!response.ok) throw new Error(data.error || "Could not load following users");
			return data;
		},
	});

	return (
		<div className='md:flex-[2_2_0] w-18 max-w-52'>
			<div className='sticky top-0 left-0 flex h-screen flex-col overflow-y-auto border-r border-white/10 bg-[#0d1421] text-slate-100 shadow-lg shadow-black/10 w-20 md:w-full'>
				<Link to='/' className='flex items-center justify-center gap-2 px-3 py-4 md:justify-start'>
					<span className='grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-cyan-300 via-sky-400 to-violet-500 text-xl font-black text-slate-950 shadow-lg shadow-cyan-500/10'>M</span>
					<span className='hidden md:block'>
						<span className='block text-lg font-bold tracking-tight text-white'>MingleCart</span>
						<span className='block text-[10px] font-medium uppercase tracking-[0.18em] text-cyan-200/70'>Discover. Connect. Shop.</span>
					</span>
				</Link>
				<ul className='mt-4 flex shrink-0 flex-col gap-2'>
					<li className='flex justify-center md:justify-start'>
						<Link
							to='/'
							className='flex gap-3 items-center text-slate-300 hover:text-white hover:bg-white/[0.07] transition-all rounded-full duration-300 py-2 pl-2 pr-4 max-w-fit cursor-pointer'
						>
							<MdHomeFilled className='w-8 h-8' />
							<span className='text-lg hidden md:block'>Home</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link
							to='/notifications'
							className='flex gap-3 items-center text-slate-300 hover:text-white hover:bg-white/[0.07] transition-all rounded-full duration-300 py-2 pl-2 pr-4 max-w-fit cursor-pointer'
						>
							<IoNotifications className='w-6 h-6' />
							<span className='text-lg hidden md:block'>Notifications</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link
							to='/messages'
							className='flex max-w-fit cursor-pointer items-center gap-3 rounded-full py-2 pl-2 pr-4 text-slate-300 transition-all duration-300 hover:bg-white/[0.07] hover:text-white'
						>
							<MessageCircle className='h-6 w-6' />
							<span className='hidden text-lg md:block'>Messages</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link to='/messages/assistant' className='flex max-w-fit items-center gap-3 rounded-full py-2 pl-2 pr-4 text-slate-300 transition hover:bg-white/[0.07] hover:text-white'>
							<Bot className='h-6 w-6' />
							<span className='hidden text-lg md:block'>AI writing partner</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link
							to='/marketplace'
							className='flex gap-3 items-center text-slate-300 hover:text-white hover:bg-white/[0.07] transition-all rounded-full duration-300 py-2 pl-2 pr-4 max-w-fit cursor-pointer'
						>
							<ShoppingBag className='w-6 h-6' />
							<span className='text-lg hidden md:block'>Marketplace</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link to='/orders' className='flex max-w-fit items-center gap-3 rounded-full py-2 pl-2 pr-4 text-slate-300 transition hover:bg-white/[0.07] hover:text-white'>
							<ClipboardList className='h-6 w-6' />
							<span className='hidden text-lg md:block'>My orders</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link to='/orders/assistant' className='flex max-w-fit items-center gap-3 rounded-full py-2 pl-2 pr-4 text-slate-300 transition hover:bg-white/[0.07] hover:text-white'>
							<Bot className='h-6 w-6' />
							<span className='hidden text-lg md:block'>Order assistant</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link to='/seller/orders' className='flex max-w-fit items-center gap-3 rounded-full py-2 pl-2 pr-4 text-slate-300 transition hover:bg-white/[0.07] hover:text-white'>
							<Store className='h-6 w-6' />
							<span className='hidden text-lg md:block'>Seller orders</span>
						</Link>
					</li>
					<li className='flex justify-center md:justify-start'>
						<Link to='/seller/assistant' className='flex max-w-fit items-center gap-3 rounded-full py-2 pl-2 pr-4 text-slate-300 transition hover:bg-white/[0.07] hover:text-white'>
							<Bot className='h-6 w-6' />
							<span className='hidden text-lg md:block'>Seller assistant</span>
						</Link>
					</li>

					<li className='flex justify-center md:justify-start'>
						<Link
							to={`/profile/${authUser?.username}`}
							className='flex gap-3 items-center text-slate-300 hover:text-white hover:bg-white/[0.07] transition-all rounded-full duration-300 py-2 pl-2 pr-4 max-w-fit cursor-pointer'
						>
							<FaUser className='w-6 h-6' />
							<span className='text-lg hidden md:block'>Profile</span>
						</Link>
					</li>
				</ul>

				<section className='mt-5 flex min-h-32 flex-1 flex-col px-1 md:px-2'>
					<h2 className='mb-2 hidden px-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 md:block'>
						Following
					</h2>
					<div className='min-h-0 flex-1 space-y-1 overflow-y-auto'>
						{followingLoading &&
							[0, 1, 2].map((item) => (
								<div key={item} className='flex justify-center py-1 md:justify-start md:px-2'>
									<div className='h-10 w-10 animate-pulse rounded-2xl bg-white/10' />
								</div>
							))}
						{followingFailed && (
							<p role='alert' className='hidden px-2 py-2 text-xs text-rose-700 md:block'>
								Could not load following.
							</p>
						)}
						{!followingLoading && !followingFailed && followingUsers.length === 0 && (
							<p className='hidden px-2 py-2 text-xs leading-5 text-slate-500 md:block'>
								Follow people to start chatting.
							</p>
						)}
						{followingUsers.map((user) => {
							const isOnline = onlineUsers.includes(String(user._id));
							return (
								<Link
									key={user._id}
									to={`/messages/${user._id}`}
									title={`Message ${user.fullName}`}
									aria-label={`Message ${user.fullName}`}
									className='group flex items-center justify-center gap-3 rounded-2xl p-1.5 transition hover:bg-white/[0.06] md:justify-start md:px-2'
								>
									<div className='relative shrink-0'>
										<img
											src={user.profileImg || '/avatar-placeholder.png'}
											alt=''
											className='h-10 w-10 rounded-2xl object-cover'
										/>
										<span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0d1421] ${isOnline ? 'bg-emerald-500' : 'bg-slate-600'}`} />
									</div>
									<div className='hidden min-w-0 flex-1 md:block'>
										<p className='truncate text-sm font-medium text-slate-100'>{user.fullName}</p>
										<p className='truncate text-xs text-slate-500'>@{user.username}</p>
									</div>
									<MessageCircle size={15} className='hidden shrink-0 text-slate-400 group-hover:text-violet-600 md:block' />
								</Link>
							);
						})}
					</div>
				</section>

				{authUser && (
					<Link
						to={`/profile/${authUser.username}`}
						className='mb-5 mt-3 flex shrink-0 items-start gap-2 rounded-full px-3 py-2 transition-all duration-300 hover:bg-white/[0.07] md:mb-8 md:px-4'
					>
						<div className='avatar hidden md:inline-flex'>
							<div className='w-8 rounded-full'>
								<img src={authUser?.profileImg || "/avatar-placeholder.png"} />
							</div>
						</div>
						<div className='flex justify-between flex-1'>
							<div className='hidden md:block'>
								<p className='text-slate-100 font-bold text-sm w-20 truncate'>{authUser?.fullName}</p>
								<p className='text-slate-500 text-sm'>@{authUser?.username}</p>
							</div>
							<BiLogOut
								className='w-5 h-5 cursor-pointer text-slate-400 hover:text-rose-300'
								onClick={(e) => {
									e.preventDefault();
									logout();
								}}
							/>
						</div>
					</Link>
				)}
			</div>
		</div>
	);
};
export default Sidebar;
