/**
 * Google Drive API Route (Host Mode)
 * 
 * Server-side route for saving/loading projects using host's service account.
 * Requires: GOOGLE_SERVICE_ACCOUNT_KEY environment variable.
 */

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const { projectData, userId } = body;

    if (!projectData || !userId) {
      return Response.json(
        { error: 'Missing projectData or userId' },
        { status: 400 }
      );
    }

    // TODO: Implement service account Google Drive upload
    // Requires googleapis package with service account credentials
    // For now, return a mock response
    
    return Response.json({
      success: true,
      fileId: `mock_${Date.now()}`,
      message: 'Project saved (mock — configure service account for real storage)',
    });
  } catch (error) {
    return Response.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  const { searchParams } = request.nextUrl;
  const userId = searchParams.get('userId');

  if (!userId) {
    return Response.json(
      { error: 'Missing userId parameter' },
      { status: 400 }
    );
  }

  // TODO: Implement service account listing
  // For now, return empty list
  
  return Response.json([]);
}

export async function DELETE(request) {
  const { searchParams } = request.nextUrl;
  const fileId = searchParams.get('fileId');

  if (!fileId) {
    return Response.json(
      { error: 'Missing fileId parameter' },
      { status: 400 }
    );
  }

  // TODO: Implement service account file deletion
  
  return Response.json({ success: true });
}
