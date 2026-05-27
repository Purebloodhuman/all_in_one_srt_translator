/**
 * SRT Parser & Serializer
 * 
 * Handles parsing SRT subtitle files and serializing them back.
 * Supports: BOM markers, multi-line text, various line endings.
 */

/**
 * Parse SRT time string to milliseconds
 * @param {string} timeStr - "HH:MM:SS,mmm"
 * @returns {number} milliseconds
 */
export function timeToMs(timeStr) {
  const match = timeStr.trim().match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
  if (!match) return 0;
  const [, hours, minutes, seconds, ms] = match;
  return (
    parseInt(hours) * 3600000 +
    parseInt(minutes) * 60000 +
    parseInt(seconds) * 1000 +
    parseInt(ms)
  );
}

/**
 * Convert milliseconds to SRT time string
 * @param {number} ms - milliseconds
 * @returns {string} "HH:MM:SS,mmm"
 */
export function msToTime(ms) {
  if (ms < 0) ms = 0;
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milliseconds = ms % 1000;
  return (
    String(hours).padStart(2, '0') + ':' +
    String(minutes).padStart(2, '0') + ':' +
    String(seconds).padStart(2, '0') + ',' +
    String(milliseconds).padStart(3, '0')
  );
}

/**
 * Parse SRT file content into structured blocks
 * @param {string} content - Raw SRT file text
 * @returns {Array<{id: number, startTime: string, endTime: string, startMs: number, endMs: number, text: string}>}
 */
export function parseSRT(content) {
  if (!content || typeof content !== 'string') return [];

  // Remove BOM marker if present
  let text = content.replace(/^\uFEFF/, '');
  
  // Normalize line endings
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Split into blocks by double newlines
  const rawBlocks = text.split(/\n\n+/).filter(block => block.trim());
  
  const blocks = [];
  
  for (const rawBlock of rawBlocks) {
    const lines = rawBlock.trim().split('\n');
    
    if (lines.length < 2) continue;
    
    // First line: sequence number
    const seqNum = parseInt(lines[0].trim());
    if (isNaN(seqNum)) continue;
    
    // Second line: timestamps
    const timeMatch = lines[1].match(
      /(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/
    );
    if (!timeMatch) continue;
    
    const startTime = timeMatch[1].replace('.', ',');
    const endTime = timeMatch[2].replace('.', ',');
    
    // Remaining lines: subtitle text
    const subtitleText = lines.slice(2).join('\n').trim();
    
    blocks.push({
      id: seqNum,
      startTime,
      endTime,
      startMs: timeToMs(startTime),
      endMs: timeToMs(endTime),
      text: subtitleText,
    });
  }
  
  return blocks;
}

/**
 * Serialize structured blocks back to SRT format
 * @param {Array} blocks - Array of subtitle blocks
 * @returns {string} SRT formatted string
 */
export function serializeSRT(blocks) {
  return blocks
    .map((block, index) => {
      const id = index + 1;
      const startTime = block.startTime || msToTime(block.startMs);
      const endTime = block.endTime || msToTime(block.endMs);
      return `${id}\n${startTime} --> ${endTime}\n${block.text}`;
    })
    .join('\n\n') + '\n';
}

/**
 * Validate a time string format
 * @param {string} timeStr 
 * @returns {boolean}
 */
export function isValidTimeString(timeStr) {
  return /^\d{2}:\d{2}:\d{2},\d{3}$/.test(timeStr);
}

/**
 * Renumber all blocks sequentially starting from 1
 * @param {Array} blocks 
 * @returns {Array} blocks with updated IDs
 */
export function renumberBlocks(blocks) {
  return blocks.map((block, index) => ({
    ...block,
    id: index + 1,
  }));
}

/**
 * Create a new empty subtitle block
 * @param {number} id 
 * @param {number} startMs 
 * @param {number} endMs 
 * @returns {Object} New subtitle block
 */
export function createEmptyBlock(id, startMs = 0, endMs = 1000) {
  return {
    id,
    startTime: msToTime(startMs),
    endTime: msToTime(endMs),
    startMs,
    endMs,
    text: '',
  };
}
