const {
    DynamoDBClient
} = require("@aws-sdk/client-dynamodb");

const {
    DynamoDBDocumentClient,
    PutCommand,
    ScanCommand,
    DeleteCommand
} = require("@aws-sdk/lib-dynamodb");

const client = new DynamoDBClient({});

const db = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_NAME;

exports.handler = async (event) => {

    try {

        const method = event.requestContext.http.method;

        // CREATE NOTE
        if (method === "POST") {

            const body = JSON.parse(event.body || "{}");

            const title = String(body.title || "").trim();
            const content = String(body.content || "").trim();

            if (!title || !content) {
                return response(400, {
                    message: "Title and content are required"
                });
            }

            if (title.length > 100 || content.length > 5000) {
                return response(400, {
                    message: "Note is too long"
                });
            }

            const note = {
                noteId: require("crypto").randomUUID(),
                title,
                content,
                createdAt: new Date().toISOString()
            };

            await db.send(new PutCommand({
                TableName: TABLE_NAME,
                Item: note
            }));

            return response(201, {
                message: "Note saved successfully",
                note
            });
        }

        // GET ALL NOTES
        if (method === "GET") {

            const result = await db.send(new ScanCommand({
                TableName: TABLE_NAME
            }));

            const notes = (result.Items || []).sort(
                (a, b) =>
                    new Date(b.createdAt) -
                    new Date(a.createdAt)
            );

            return response(200, { notes });
        }

        // DELETE NOTE
        if (method === "DELETE") {

            const noteId = event.pathParameters?.noteId;

            if (!noteId) {
                return response(400, {
                    message: "Note ID is required"
                });
            }

            await db.send(new DeleteCommand({
                TableName: TABLE_NAME,
                Key: { noteId }
            }));

            return response(200, {
                message: "Note deleted successfully"
            });
        }

        return response(404, {
            message: "Route not found"
        });

    } catch (error) {

        console.error("Application error:", error);

        return response(500, {
            message: "Something went wrong"
        });
    }
};

function response(statusCode, data) {
    return {
        statusCode,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    };
}