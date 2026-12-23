// What stands for a pin: its line icon, emoji or letters. Its name is said beside it.

import {
	BoltIcon,
	BuildIcon,
	CalendarMonthIcon,
	CodeIcon,
	EditIcon,
	ForumIcon,
	GroupIcon,
	HomeIcon,
	MenuBookIcon,
	PublicIcon,
	SmartToyIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";
import { faceOf, type IconName } from "./icons.ts";
import {
	ApartmentIcon,
	BalanceIcon,
	BugReportIcon,
	CampaignIcon,
	CircleIcon,
	CreditCardIcon,
	DatabaseIcon,
	DiamondIcon,
	EcgHeartIcon,
	FlightIcon,
	HandshakeIcon,
	HeadsetMicIcon,
	LightbulbIcon,
	MovieIcon,
	MusicNoteIcon,
	PaletteIcon,
	PhotoCameraIcon,
	PottedPlantIcon,
	RestaurantIcon,
	RocketLaunchIcon,
	SchoolIcon,
	ScienceIcon,
	SellIcon,
	StarIcon,
	StorefrontIcon,
	TargetIcon,
	TrendingUpIcon,
} from "./material-symbols.tsx";
import type { ShownPin } from "./pins.ts";
import styles from "./sidebar.module.css";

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

export function PinFace({ pin }: { readonly pin: Pick<ShownPin, "icon" | "letters"> }) {
	const face = faceOf(pin.icon);
	if (face.kind === "icon") return <LineIcon name={face.name} />;
	return (
		<span aria-hidden="true" className={styles[face.kind]}>
			{face.kind === "emoji" ? face.emoji : pin.letters}
		</span>
	);
}
