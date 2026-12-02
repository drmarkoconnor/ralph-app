import assert from 'node:assert/strict'
import { File } from 'node:buffer'
import test from 'node:test'
import { createLectureFile, readLectureFile, LECTURE_FILE_ACCEPT } from './lectureFiles.js'
import { freshLecture } from './lectureLibrary.js'
import { createSession, MAX_LECTURE_FILE_BYTES, serializeLecture } from './lectureModel.js'

test('.ralph download and reopen preserve every example and exact teaching point', async () => {
	const source = freshLecture('finesse-two-positions')
	const download = createLectureFile(source)
	assert.match(download.name, /\.ralph$/)
	assert.equal(download.type, 'application/json')
	const reopened = await readLectureFile(new File([download.contents], download.name))
	assert.deepEqual(reopened, source)
	for (let index = 0; index < source.examples.length; index += 1) {
		for (let point = 0; point < source.examples[index].points.length; point += 1) {
			assert.deepEqual(createSession(reopened.examples[index], point), createSession(source.examples[index], point))
		}
	}
	assert.deepEqual(JSON.parse(download.contents), source)
})

test('earlier lecture JSON files remain readable regardless of MIME type', async () => {
	const source = freshLecture('establish-long-suit')
	for (const name of ['Old lesson.ralph-lecture.json', 'Old lesson.json', 'Lesson.RALPH']) {
		const reopened = await readLectureFile(new File([serializeLecture(source)], name, { type: 'text/plain' }))
		assert.deepEqual(reopened, source)
	}
	assert.equal(LECTURE_FILE_ACCEPT, '.ralph,.json')
})

test('download filenames preserve readable titles but exclude paths and duplicate extensions', () => {
	const source = freshLecture('finesse-two-positions')
	assert.equal(createLectureFile({ ...source, title: 'Ralph’s finesse: A/Q?' }).name, 'Ralph’s finesse AQ.ralph')
	assert.equal(createLectureFile({ ...source, title: '../My lesson.ralph-lecture.json' }).name, 'My lesson.ralph')
	assert.equal(createLectureFile({ ...source, title: 'My lesson.RALPH' }).name, 'My lesson.ralph')
	assert.equal(createLectureFile({ ...source, title: '/:' }).name, 'My lecture.ralph')
	assert.ok(new TextEncoder().encode(createLectureFile({ ...source, title: '🃏'.repeat(80) }).name).length < 255)
})

test('renaming PBN or malformed content does not turn it into a valid lecture', async () => {
	await assert.rejects(readLectureFile(new File(['[Board "1"]'], 'renamed.ralph')), /valid JSON lecture/)
	await assert.rejects(readLectureFile(new File(['{}'], 'empty.ralph')), /Ralph lecture file/)
	const source = freshLecture('finesse-two-positions')
	await assert.rejects(readLectureFile(new File([JSON.stringify({ ...source, version: 2 })], 'future.ralph')), /version is not supported/)
	assert.throws(() => createLectureFile({ ...source, format: 'pbn' }), /Ralph lecture file/)
})

test('oversize files are rejected before reading their contents', async () => {
	let read = false
	await assert.rejects(readLectureFile({ size: MAX_LECTURE_FILE_BYTES + 1, text() { read = true; return '' } }), /Maximum size is 2 MB/)
	assert.equal(read, false)
})
