import { MAX_LECTURE_FILE_BYTES, parseLecture, serializeLecture } from './lectureModel.js'

// The extension identifies the workspace. The validated, versioned JSON inside
// is unchanged, so lectures saved by the first release remain readable.
export const LECTURE_FILE_ACCEPT = '.ralph,.json'

export function createLectureFile(lecture) {
	const contents = serializeLecture(lecture)
	const name = lecture.title
		.normalize('NFC')
		.replace(/[<>:"/\\|?*]/g, '')
		.replace(/\p{Control}/gu, '')
		.trim()
		.replace(/\.(?:ralph-lecture\.json|ralph|json)$/i, '')
		.replace(/^\.+/, '')
		.replace(/[. ]+$/g, '')
	const shortName = Array.from(name).slice(0, 60).join('').replace(/[. ]+$/g, '')
	return { name: `${shortName || 'My lecture'}.ralph`, type: 'application/json', contents }
}

export async function readLectureFile(file) {
	if (file.size > MAX_LECTURE_FILE_BYTES) throw new Error('The lecture file is too large. Maximum size is 2 MB.')
	// Custom extensions can have an empty MIME type. Inspect the content rather
	// than the extension or MIME type, including legacy .ralph-lecture.json files.
	return parseLecture(await file.text())
}
