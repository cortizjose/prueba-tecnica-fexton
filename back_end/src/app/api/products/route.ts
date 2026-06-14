import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { productSchema } from "../../../lib/validations";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const categoria = searchParams.get("categoria");
    const search = searchParams.get("search");
    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 10;

    const where = {
      activo: true,

      ...(categoria
        ? {
            categoria,
          }
        : {}),

      ...(search
        ? {
            OR: [
              {
                nombre: {
                  contains: search,
                },
              },
              {
                descripcion: {
                  contains: search,
                },
              },
            ],
          }
        : {}),
    };

    const total = await prisma.product.count({
      where,
    });

    const products = await prisma.product.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        data: products,
        total,
        page,
        limit,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("[GET_PRODUCTS]", error);

    return NextResponse.json(
      {
        error: true,
        message: "Error al obtener productos",
      },
      {
        status: 500,
      }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: true, message: "JSON inválido" }, { status: 400 });
    }

    // Validación con Zod
    const validation = productSchema.safeParse(body);

    if (!validation.success) {
      const error = validation.error.issues[0];
      return NextResponse.json(
        {
          error: true,
          message: error.message,
          field: error.path[0],
        },
        { status: 400 }
      );
    }

    const newProduct = await prisma.product.create({
      data: validation.data,
    });

    return NextResponse.json({ data: newProduct }, { status: 201 });
  } catch (error) {
    console.error("[POST_PRODUCT]", error);
    return NextResponse.json(
      { error: true, message: "Error al crear producto" },
      { status: 500 }
    );
  }
}
