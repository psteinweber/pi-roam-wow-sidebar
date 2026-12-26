// What stands for a place: its line icon, emoji or letters, in its colour. Its name is said beside it.

import type { ComponentType } from "react";
import { faceOf, type IconName } from "./icons.ts";
import { colorOf, type Look } from "./looks.ts";
import {
	ApartmentIcon,
	BalanceIcon,
	BoltIcon,
	BugReportIcon,
	BuildIcon,
	CalendarMonthIcon,
	CampaignIcon,
	CircleIcon,
	CodeIcon,
	CreditCardIcon,
	DatabaseIcon,
	DiamondIcon,
	EcgHeartIcon,
	EditIcon,
	FlightIcon,
	ForumIcon,
	GroupIcon,
	HandshakeIcon,
	HeadsetMicIcon,
	HomeIcon,
	LightbulbIcon,
	MenuBookIcon,
	MovieIcon,
	MusicNoteIcon,
	Outline,
	PaletteIcon,
	PhotoCameraIcon,
	PottedPlantIcon,
	PublicIcon,
	RestaurantIcon,
	RocketLaunchIcon,
	SchoolIcon,
	ScienceIcon,
	SellIcon,
	SmartToyIcon,
	StarIcon,
	StorefrontIcon,
	TargetIcon,
	TrendingUpIcon,
} from "./material-symbols.tsx";
import styles from "./sidebar.module.css";
import { SiteIcon } from "./site-icon.tsx";

const DRAWN: Readonly<Record<IconName, ComponentType>> = {
	growth: TrendingUpIcon,
	marketing: CampaignIcon,
	sales: HandshakeIcon,
	offers: SellIcon,
	shop: StorefrontIcon,
	payments: CreditCardIcon,
	support: HeadsetMicIcon,
	legal: BalanceIcon,
	people: GroupIcon,
	ideas: LightbulbIcon,
	goals: TargetIcon,
	calendar: CalendarMonthIcon,
	chat: ForumIcon,
	launch: RocketLaunchIcon,
	design: PaletteIcon,
	video: MovieIcon,
	photo: PhotoCameraIcon,
	music: MusicNoteIcon,
	writing: EditIcon,
	code: CodeIcon,
	science: ScienceIcon,
	tools: BuildIcon,
	bugs: BugReportIcon,
	robots: SmartToyIcon,
	data: DatabaseIcon,
	books: MenuBookIcon,
	home: HomeIcon,
	office: ApartmentIcon,
	school: SchoolIcon,
	world: PublicIcon,
	nature: PottedPlantIcon,
	health: EcgHeartIcon,
	food: RestaurantIcon,
	travel: FlightIcon,
	star: StarIcon,
	lightning: BoltIcon,
	circle: CircleIcon,
	diamond: DiamondIcon,
};

export function LineIcon({ name }: { readonly name: IconName }) {
	const Drawn = DRAWN[name];
	return <Drawn />;
}

export function Face(props: { readonly look: Look | undefined; readonly letters: string }) {
	const { look, letters } = props;
	const face = faceOf(look?.icon, look?.outline);
	return (
		<span
			aria-hidden="true"
			className={`${styles.face} ${face.kind === "emoji" ? styles.emoji : face.kind === "letters" ? styles.letters : ""}`}
			data-wow-sidebar-color={colorOf(look)}
		>
			{face.kind === "icon" ? (
				<LineIcon name={face.name} />
			) : face.kind === "outline" ? (
				<Outline path={face.outline} />
			) : face.kind === "site" ? (
				<SiteIcon instead={letters || <PublicIcon />} picture={face.picture} />
			) : face.kind === "emoji" ? (
				face.emoji
			) : (
				letters
			)}
		</span>
	);
}
