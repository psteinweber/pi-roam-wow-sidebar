// The plus: pins a folder, or makes a space. With neither yet it says in words what it is for.

import { Button } from "@earendil-works/elanor-react";
import { AddIcon, KeepIcon, Menu, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages } from "./messages.ts";
import { AllIcon } from "./row-icons.tsx";
import styles from "./sidebar.module.css";

export function Plus(props: {
	readonly hint: boolean;
	readonly onPin: () => void;
	/** `undefined`: there can be no other one now. */
	readonly onSpace: (() => void) | undefined;
}) {
	const { hint, onPin, onSpace } = props;
	const { t } = useMessages(messages);
	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					hint ? (
						<Button
							className={styles.hint}
							data-wow-sidebar-plus=""
							hierarchy="tertiary"
							iconStart={<KeepIcon />}
							type="button"
						/>
					) : (
						<button
							aria-label={t("plus")}
							className={styles.icon}
							data-wow-sidebar-plus=""
							tabIndex={-1}
							title={t("plus")}
							type="button"
						/>
					)
				}
			>
				{hint ? (
					t("hint")
				) : (
					<span className={styles.cell}>
						<AddIcon />
					</span>
				)}
			</Menu.Trigger>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup>
						<Menu.Item closeOnClick icon={<KeepIcon />} onClick={onPin}>
							{t("pinFolder")}
						</Menu.Item>
						{onSpace === undefined ? null : (
							<Menu.Item closeOnClick icon={<AllIcon />} onClick={onSpace}>
								{t("newSpace")}
							</Menu.Item>
						)}
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}
