import { ArrowRight } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const EMPTY_USERNAME = "Type a chess.com username first. We cannot look up nobody.";

/** Real, public accounts: one click fills the field and the visitor submits. */
const EXAMPLES = ["hikaru", "erik", "magnuscarlsen"] as const;

/** chess.com names never carry the @ people paste in from profiles. */
function normaliseUsername(raw: string) {
	return raw.trim().replace(/^@+/, "").trim();
}

interface UsernameFormProps {
	className?: string;
}

export function UsernameForm({ className }: UsernameFormProps) {
	const navigate = useNavigate();
	const fieldId = useId();
	const inputRef = useRef<HTMLInputElement>(null);
	const [value, setValue] = useState("");
	const [error, setError] = useState("");
	const hasValue = value.trim().length > 0;

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const username = normaliseUsername(value);

		if (!username) {
			setError(EMPTY_USERNAME);
			return;
		}

		setError("");
		void navigate(`/u/${encodeURIComponent(username)}`, { replace: false });
	}

	function fillExample(name: string) {
		setValue(name);
		setError("");
		inputRef.current?.focus();
	}

	return (
		<form
			noValidate
			onSubmit={handleSubmit}
			className={cn("flex w-full flex-col gap-3", className)}
		>
			<div className="relative">
				<Input
					ref={inputRef}
					id={fieldId}
					name="username"
					value={value}
					onChange={(event) => {
						setValue(event.target.value);
						if (error) setError("");
					}}
					placeholder="Your chess.com username"
					aria-label="Your chess.com username"
					enterKeyHint="search"
					autoComplete="username"
					autoCapitalize="none"
					spellCheck={false}
					aria-invalid={error ? true : undefined}
					aria-describedby={error ? `${fieldId}-error` : undefined}
					className="h-11 pr-10"
				/>
				<ArrowRight
					aria-hidden
					className={cn(
						"text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 transition duration-200 motion-reduce:transition-none",
						hasValue ? "translate-x-0 opacity-100" : "translate-x-1 opacity-0"
					)}
				/>
				<button
					type="submit"
					className="sr-only"
				>
					Show my games
				</button>
			</div>
			{error ? (
				<p
					id={`${fieldId}-error`}
					role="alert"
					className="text-danger text-xs"
				>
					{error}
				</p>
			) : null}
			<div className="flex flex-wrap items-center gap-2">
				{EXAMPLES.map((name) => (
					<button
						key={name}
						type="button"
						onClick={() => fillExample(name)}
						aria-label={`Use ${name}`}
						className="focus-ring border-border text-muted-foreground hover:bg-muted hover:text-foreground rounded-full border px-2.5 py-1 text-xs transition-colors"
					>
						{name}
					</button>
				))}
			</div>
		</form>
	);
}
