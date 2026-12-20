import { useState } from "react";

import Posts from "../../components/common/Posts";
import CreatePost from "./CreatePost";

const HomePage = () => {
	const [feedType, setFeedType] = useState("forYou");

	return (
		<div className='flex min-h-screen flex-[4_4_0] flex-col border-r border-white/10 bg-[radial-gradient(ellipse_at_top,_rgba(49,46,129,0.2),_transparent_55%),#080d18] text-white'>
			<div className='sticky top-0 z-10 flex w-full border-b border-white/10 bg-[#080d18]/85 backdrop-blur-xl' role='tablist' aria-label='Feed type'>
				{[
					{ id: "forYou", label: "For you" },
					{ id: "following", label: "Following" },
				].map(({ id, label }) => (
					<button
						key={id}
						type='button'
						role='tab'
						aria-selected={feedType === id}
						onClick={() => setFeedType(id)}
						className={`relative flex flex-1 justify-center px-4 py-4 text-sm font-semibold transition ${
							feedType === id ? "text-white" : "text-slate-400 hover:text-slate-200"
						}`}
					>
						{label}
						{feedType === id && <span className='absolute inset-x-1/3 bottom-0 h-0.5 rounded-full bg-cyan-200' />}
					</button>
				))}
			</div>

			<CreatePost />
			<Posts feedType={feedType} />
		</div>
	);
};
export default HomePage;
